# ObjectMultiplex + json-rpc-engine + pump：MetaMask 同款流式通信架构详解

---

## 为什么需要流式通信？

Chrome 扩展钱包有三个独立的 JavaScript 运行环境：

```
[网页 (inpage)]  ←→  [Content Script]  ←→  [Background Service Worker]
```

它们之间不能直接调用函数，只能通过消息传递。最朴素的做法是每次 RPC 请求都用 `chrome.runtime.sendMessage` 发一条消息，等回调。这能用，但有几个问题：

- 每次请求都是独立的，没有连接状态
- 无法在一个通道上并发多个逻辑流（比如同时处理 RPC 请求和事件推送）
- 不符合 JSON-RPC 2.0 规范
- Service Worker 重启后，正在等待的请求会丢失

MetaMask 的解法是：**把消息通道抽象成 Node.js 流，然后用流的方式组合它们**。

---

## 三个核心库

### 1. `pump` — 安全的流管道

`pump` 是 `pipe` 的增强版。Node.js 原生的 `a.pipe(b)` 有个问题：如果 `b` 出错或关闭，`a` 不会自动销毁，会造成内存泄漏。

```js
import pump from 'pump';

// 等价于 a.pipe(b).pipe(a)，但任何一端出错都会清理所有流
pump(a, b, a, (err) => {
  if (err) console.error('stream error:', err.message);
});
```

**双向管道**是流式 RPC 的基础：请求从 `a` 流向 `b`，响应从 `b` 流回 `a`。

### 2. `obj-multiplex` — 单连接多通道

想象你有一根网线（一个 `chrome.runtime.Port`），但你想在上面同时跑两条"虚拟线路"：一条传 RPC 请求，一条传事件推送。`ObjectMultiplex` 就是做这个的。

```js
import ObjectMultiplex from 'obj-multiplex';

const mux = new ObjectMultiplex();

// 创建两个逻辑子流，共享同一个底层连接
const rpcStream     = mux.createStream('provider');  // RPC 请求/响应
const controlStream = mux.createStream('control');   // 事件推送

// 把 mux 接到实际的传输层（比如 chrome port）
pump(mux, portStream, mux);
```

`ObjectMultiplex` 在每条消息上加一个 `name` 字段标记它属于哪个子流，接收端根据 `name` 分发到对应的子流。对上层代码来说，`rpcStream` 和 `controlStream` 就是两个独立的流，完全感知不到底层是共享的。

### 3. `@metamask/json-rpc-engine` — 中间件式 JSON-RPC 处理器

`JsonRpcEngine` 是一个洋葱模型的 JSON-RPC 请求处理器，类似 Koa/Express 的中间件链：

```js
import { JsonRpcEngine } from '@metamask/json-rpc-engine';

const engine = new JsonRpcEngine();

// 中间件签名：(req, res, next, end)
engine.push((req, res, next, end) => {
  if (req.method === 'eth_chainId') {
    res.result = '0x1';
    end();  // 结束处理，不往下传
  } else {
    next(); // 传给下一个中间件
  }
});

// 处理请求
engine.handle({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }, (err, response) => {
  console.log(response.result); // '0x1'
});
```

### 4. `json-rpc-middleware-stream` — 把 Engine 和流连起来

这个库提供两个工具函数，是整个架构的"胶水"：

**`createStreamMiddleware()`** — 在 inpage 侧使用，把 JsonRpcEngine 的请求序列化后写入流，把流里收到的响应反序列化后交回 engine：

```js
import { createStreamMiddleware } from 'json-rpc-middleware-stream';

const streamMiddleware = createStreamMiddleware();
// streamMiddleware.middleware — 插入 JsonRpcEngine 的中间件
// streamMiddleware.stream    — 连接到传输层的 Duplex 流
```

**`createEngineStream()`** — 在 background 侧使用，把一个 JsonRpcEngine 包装成 Duplex 流，从流里读请求，处理后把响应写回流：

```js
import { createEngineStream } from 'json-rpc-middleware-stream';

const engineStream = createEngineStream({ engine });
// engineStream 是一个 Duplex 流，可以直接 pump 到传输层
```

---

## 完整架构图

```
┌─────────────────────────────────────────────────────────────────────┐
│  网页环境 (inpage.ts)                                                │
│                                                                     │
│  EVMProvider.request()                                              │
│       │                                                             │
│       ▼                                                             │
│  JsonRpcEngine                                                      │
│    + createIdRemapMiddleware()   ← 防止 id 冲突                     │
│    + streamMiddleware.middleware ← 序列化请求到流                   │
│       │                                                             │
│  streamMiddleware.stream ──► mux.createStream('provider')           │
│                                                                     │
│  mux ◄──────────────────────────────────────────────────────────   │
│   │                                                                 │
│   └── createStream('control') ← 接收事件推送                        │
│                                                                     │
│  WindowPostMessageStream ('inpage' → 'content')                     │
└─────────────────────────────────────────────────────────────────────┘
                          │  window.postMessage
┌─────────────────────────────────────────────────────────────────────┐
│  Content Script (content/index.ts)                                  │
│                                                                     │
│  WindowPostMessageStream ('content' ← 'inpage')                     │
│       │                                                             │
│  pageMux.createStream('provider') ◄──► bgMux.createStream('provider')│
│  pageMux.createStream('control')  ◄──► bgMux.createStream('control') │
│                                                                     │
│  PortStream (chrome.runtime.Port)                                   │
└─────────────────────────────────────────────────────────────────────┘
                          │  chrome.runtime.Port
┌─────────────────────────────────────────────────────────────────────┐
│  Background Service Worker (background/index.ts)                    │
│                                                                     │
│  PortStream                                                         │
│       │                                                             │
│  mux.createStream('provider') ──► JsonRpcEngine                     │
│                                     + middleware → handleMessage()  │
│                                                                     │
│  mux.createStream('control')  ◄── broadcastEvent()                  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 逐层实现

### 第一层：传输适配器

两个自定义 Duplex 流，把平台 API 包装成 Node.js 流接口。

**`PortStream.ts`** — 包装 `chrome.runtime.Port`：

```ts
import { Duplex } from 'readable-stream';

export class PortStream extends Duplex {
  private _port: chrome.runtime.Port;

  constructor(port: chrome.runtime.Port) {
    super({ objectMode: true }); // objectMode: 传对象而不是 Buffer
    this._port = port;

    port.onMessage.addListener((msg) => {
      // 收到消息 → 推入可读端
      if (!this.push(msg)) {
        // 背压：消费者跟不上，但 chrome port 没有背压机制，只能忽略
      }
    });

    port.onDisconnect.addListener(() => {
      this.destroy(chrome.runtime.lastError
        ? new Error(chrome.runtime.lastError.message)
        : undefined
      );
    });
  }

  _read() {} // chrome port 是推模式，不需要实现 _read

  _write(chunk: unknown, _enc: string, cb: () => void) {
    this._port.postMessage(chunk);
    cb();
  }
}
```

**`WindowPostMessageStream.ts`** — 包装 `window.postMessage`：

```ts
import { Duplex } from 'readable-stream';

const STREAM_MSG_TYPE = '__evm_wallet_stream__';

export class WindowPostMessageStream extends Duplex {
  private _name: string;
  private _target: string;

  constructor(name: string, target: string) {
    super({ objectMode: true });
    this._name = name;
    this._target = target;

    window.addEventListener('message', this._onMessage.bind(this));
  }

  private _onMessage(event: MessageEvent) {
    const msg = event.data;
    // 只处理发给自己的消息，忽略自己发出去的（防回环）
    if (
      !msg ||
      msg.__type !== STREAM_MSG_TYPE ||
      msg.__target !== this._name
    ) return;

    this.push(msg.data);
  }

  _read() {}

  _write(chunk: unknown, _enc: string, cb: () => void) {
    window.postMessage(
      { __type: STREAM_MSG_TYPE, __target: this._target, data: chunk },
      '*'
    );
    cb();
  }
}
```

关键设计：`name` 是"我是谁"，`target` 是"我要发给谁"。inpage 创建 `('inpage', 'content')`，content 创建 `('content', 'inpage')`，这样消息只在正确的方向流动。

### 第二层：多路复用

content script 是中间人，负责把 inpage 侧的 mux 和 background 侧的 mux 桥接起来：

```ts
// content/index.ts
import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import { PortStream } from '../shared/utils/PortStream';
import { WindowPostMessageStream } from '../shared/utils/WindowPostMessageStream';
import { MUX_PROVIDER_CHANNEL, MUX_CONTROL_CHANNEL, PORT_NAME_CONTENT } from '../shared/constants';

// ── 页面侧 mux（通过 postMessage 和 inpage 通信）──────────────────────
const pageStream = new WindowPostMessageStream('content', 'inpage');
const pageMux = new ObjectMultiplex();
pump(pageMux, pageStream, pageMux);

const pageProviderStream = pageMux.createStream(MUX_PROVIDER_CHANNEL);
const pageControlStream  = pageMux.createStream(MUX_CONTROL_CHANNEL);

// ── 后台侧 mux（通过 chrome port 和 background 通信）─────────────────
function connectToBackground() {
  const port = chrome.runtime.connect({ name: PORT_NAME_CONTENT });
  const portStream = new PortStream(port);
  const bgMux = new ObjectMultiplex();

  pump(bgMux, portStream, bgMux, (err) => {
    // port 断开（SW 重启）→ 1 秒后重连
    setTimeout(connectToBackground, 1000);
  });

  const bgProviderStream = bgMux.createStream(MUX_PROVIDER_CHANNEL);
  const bgControlStream  = bgMux.createStream(MUX_CONTROL_CHANNEL);

  // provider 通道：双向透传（请求上行，响应下行）
  pump(pageProviderStream, bgProviderStream, pageProviderStream);

  // control 通道：单向，background → inpage 事件推送
  bgControlStream.on('data', (data) => {
    pageControlStream.write(data);
  });
}

connectToBackground();
```

content script 本身不处理任何业务逻辑，只是一个透明的管道。

### 第三层：inpage 侧的 JsonRpcEngine

```ts
// inpage/index.ts
import { JsonRpcEngine, createIdRemapMiddleware } from '@metamask/json-rpc-engine';
import { createStreamMiddleware } from 'json-rpc-middleware-stream';

const pageStream = new WindowPostMessageStream('inpage', 'content');
const mux = new ObjectMultiplex();
pump(mux, pageStream, mux);

const providerStream = mux.createStream(MUX_PROVIDER_CHANNEL);
const controlStream  = mux.createStream(MUX_CONTROL_CHANNEL);

// streamMiddleware 把 engine 的请求序列化到流，把流的响应反序列化回 engine
const streamMiddleware = createStreamMiddleware();
pump(streamMiddleware.stream, providerStream, streamMiddleware.stream);

const rpcEngine = new JsonRpcEngine();
rpcEngine.push(createIdRemapMiddleware()); // 防止并发请求 id 冲突
rpcEngine.push(streamMiddleware.middleware);

// EVMProvider.request() 的实现
async request({ method, params }) {
  return new Promise((resolve, reject) => {
    rpcEngine.handle(
      { jsonrpc: '2.0', id: Date.now(), method, params: params ?? [] },
      (err, response) => {
        if (err) return reject(err);
        if (response.error) return reject(new Error(response.error.message));
        resolve(response.result);
      }
    );
  });
}

// 监听 background 推送的事件
controlStream.on('data', (msg: { event: string; data: unknown }) => {
  if (msg?.event) provider._emit(msg.event, msg.data);
});
```

`createIdRemapMiddleware` 很重要：DApp 可能同时发多个请求，它们的 `id` 可能冲突（比如都用 `1`）。这个中间件在发出前把 id 替换成唯一值，收到响应后再换回来。

### 第四层：background 侧的 JsonRpcEngine

```ts
// background/index.ts（新增部分）
import { JsonRpcEngine } from '@metamask/json-rpc-engine';
import { createEngineStream } from 'json-rpc-middleware-stream';

const contentControlStreams = new Set<Duplex>();

function broadcastEvent(event: string, data: unknown) {
  const msg = { event, data };
  contentControlStreams.forEach((stream) => {
    try { stream.write(msg); } catch { /* tab 已关闭 */ }
  });
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === PORT_NAME_CONTENT) {
    const portStream = new PortStream(port);
    const mux = new ObjectMultiplex();
    pump(mux, portStream, mux);

    const providerStream = mux.createStream(MUX_PROVIDER_CHANNEL);
    const controlStream  = mux.createStream(MUX_CONTROL_CHANNEL);

    // 保存 control 流，用于后续推送事件
    contentControlStreams.add(controlStream);
    port.onDisconnect.addListener(() => contentControlStreams.delete(controlStream));

    // 创建 engine，把流里的请求交给现有的 handleMessage() 处理
    const engine = new JsonRpcEngine();
    engine.push((req, res, _next, end) => {
      const origin = port.sender?.origin ?? '';
      handleMessage({ ...req, origin }, port.sender!)
        .then((result) => { res.result = result; end(); })
        .catch((e) => { res.error = { code: -32603, message: e.message }; end(); });
    });

    // createEngineStream 把 engine 包装成流
    const engineStream = createEngineStream({ engine });
    pump(engineStream, providerStream, engineStream);
  }
});
```

`createEngineStream` 是关键：它让 background 侧的 engine 表现得像一个流——从流里读 JSON-RPC 请求，处理后把响应写回流。这样 `pump(engineStream, providerStream, engineStream)` 就形成了一个完整的请求-响应循环。

---

## 数据流追踪：一次 `eth_chainId` 请求

```js
1. DApp 调用 window.ethereum.request({ method: 'eth_chainId' })

2. [inpage] rpcEngine.handle({ jsonrpc:'2.0', id:1, method:'eth_chainId', params:[] })
   → idRemapMiddleware 把 id 改为唯一值，比如 'remap_42'
   → streamMiddleware 把请求序列化，写入 streamMiddleware.stream

3. [inpage] streamMiddleware.stream → providerStream (mux 子流)
   → mux 加上 name:'provider' 标记
   → WindowPostMessageStream 发出 postMessage

4. [content] WindowPostMessageStream 收到消息
   → pageMux 根据 name:'provider' 路由到 pageProviderStream
   → pump 透传到 bgProviderStream
   → bgMux 加上 name:'provider' 标记
   → PortStream 调用 port.postMessage()

5. [background] PortStream 收到消息
   → mux 根据 name:'provider' 路由到 providerStream
   → engineStream 读取请求，交给 engine.handle()
   → 中间件调用 handleMessage({ method:'eth_chainId' })
   → 返回 '0x1'
   → res.result = '0x1'; end()
   → engineStream 把响应写回 providerStream

6. 响应原路返回（步骤 5→4→3→2 逆向）

7. [inpage] streamMiddleware 收到响应
   → idRemapMiddleware 把 id 从 'remap_42' 改回 1
   → rpcEngine 找到对应的 pending callback，调用 resolve('0x1')

8. DApp 的 Promise resolve，得到 '0x1'
```

整个过程对 DApp 来说就是一个普通的 async 函数调用，底层的流、多路复用、跨环境通信全部透明。

---

## 事件推送：`chainChanged`

事件推送是单向的，从 background 流向 inpage：

```js
1. [background] 用户切换网络
   → broadcastEvent('chainChanged', '0x38')
   → 遍历 contentControlStreams，每个 controlStream.write({ event:'chainChanged', data:'0x38' })

2. [content] bgControlStream 收到数据
   → bgControlStream.on('data', ...) 触发
   → pageControlStream.write(data)  // 转发到页面侧

3. [inpage] controlStream 收到数据
   → controlStream.on('data', (msg) => provider._emit(msg.event, msg.data))
   → provider._emit('chainChanged', '0x38')
   → 更新 provider.chainId
   → 触发所有注册了 'chainChanged' 的监听器

4. DApp 的监听器被调用
   window.ethereum.on('chainChanged', (chainId) => { ... })
```

---

## 关键设计决策

**为什么用 `objectMode: true`？**

默认的 Node.js 流传输 `Buffer`（二进制数据）。我们传的是 JavaScript 对象（JSON-RPC 消息），所以需要 `objectMode: true`，流会直接传递对象引用，不做序列化。

**为什么 content script 不用 JsonRpcEngine？**

content script 只是透明管道，不需要理解 JSON-RPC 协议。它只做字节（对象）转发，这样 background 的 engine 可以直接和 inpage 的 engine 通信，content script 不参与协议处理。

**为什么需要 `createIdRemapMiddleware`？**

DApp 代码可能同时发多个请求，且 id 可能重复（很多 DApp 用递增整数或时间戳）。`createIdRemapMiddleware` 在 inpage 侧统一管理 id 映射，确保每个在途请求有唯一 id，响应回来后再映射回原始 id。

**为什么 background 保留 `chrome.runtime.onMessage`？**

popup → background 的通信（钱包操作：解锁、切换网络等）继续用 `sendMessage`，因为 popup 是扩展自己的页面，不是 DApp，不需要流式通信。只有 DApp（通过 content script）才走流式通道。

---

## webpack 配置

浏览器环境没有 Node.js 内置模块，需要 polyfill：

```js
// webpack.config.js
resolve: {
  fallback: {
    stream: require.resolve('stream-browserify'), // readable-stream 依赖
    buffer: require.resolve('buffer/'),
    process: require.resolve('process/browser'),
  },
},
plugins: [
  new webpack.ProvidePlugin({
    Buffer: ['buffer', 'Buffer'],   // 全局注入 Buffer
    process: 'process/browser',     // 全局注入 process
  }),
],
```

---

## 总结

| 库 | 职责 |
|---|---|
| `pump` | 安全连接流，任一端出错自动清理 |
| `obj-multiplex` | 单连接多通道，按 name 路由消息 |
| `@metamask/json-rpc-engine` | 中间件式 JSON-RPC 处理，支持 async |
| `json-rpc-middleware-stream` | 桥接 engine 和流（`createStreamMiddleware` / `createEngineStream`） |
| `readable-stream` | Node.js streams 的浏览器 polyfill |
| `PortStream` | 把 chrome.runtime.Port 包装成流 |
| `WindowPostMessageStream` | 把 window.postMessage 包装成流 |

这套架构的核心思想是**一切皆流**：不管底层传输是 postMessage 还是 chrome port，上层代码都用统一的流接口操作。`ObjectMultiplex` 解决了"一根管子跑多路数据"的问题，`JsonRpcEngine` 解决了"请求-响应匹配"的问题，`pump` 解决了"流的生命周期管理"问题。三者组合，就是 MetaMask 用了多年的通信基础设施。
