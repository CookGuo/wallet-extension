# 助记词 / 私钥展示：Canvas 渲染 vs 明文 DOM

## 背景

钱包在展示助记词和私钥时，有两种主流方案：

1. **明文 DOM** — 直接把字符串渲染成 HTML 文本节点
2. **Canvas 渲染** — 用 `<canvas>` 把文字绘制成像素图像，DOM 里不存在任何明文

MetaMask、OKX Wallet、Rabby 等主流钱包均采用 Canvas 方案。

---

## 威胁模型

在讨论两种方案之前，先明确需要防范的攻击类型：

| 威胁 | 说明 |
|---|---|
| 恶意浏览器扩展 | 通过 `document.querySelector` 读取 DOM 文本 |
| 页面内 XSS | 注入脚本读取 DOM 或监听剪贴板 |
| 自动化截图 + OCR | 程序截图后用 OCR 提取文字 |
| 用户手动截图 | 用户自己截屏，图片被他人获取 |
| 屏幕录制软件 | 录屏工具实时捕获屏幕内容 |
| 开发者工具检查 | 打开 DevTools 直接查看 DOM |

---

## 明文 DOM 的问题

### 1. 恶意扩展可直接读取

```js
// 任何有 content script 权限的扩展都能这样做
document.querySelectorAll('.mnemonic-word').forEach(el => {
  console.log(el.textContent); // 直接拿到助记词
})
```

Chrome 扩展的 content script 默认可以访问页面 DOM，明文节点毫无防护。

### 2. OCR 可完整识别

截图后，系统自带的文字识别（iOS、Android、macOS、Windows）或第三方 OCR 工具可以 100% 准确提取标准字体渲染的文字。

### 3. `user-select: none` 无效

CSS 禁止选中只影响鼠标操作，DevTools 里仍然可以直接看到文本内容，脚本也可以读取。

### 4. `html2canvas` 等截图库

页面内如果存在第三方 SDK（埋点、客服、广告），这些 SDK 有时会调用截图 API，明文会被完整捕获并上传。

### 5. 剪贴板监听

如果页面提供"复制"按钮，XSS 或恶意扩展可以监听 `copy` 事件或劫持 `navigator.clipboard.writeText`。

---

## Canvas 渲染的优势

### 1. DOM 里没有明文

```html
<!-- 明文方案 -->
<div class="word">abandon</div>

<!-- Canvas 方案 -->
<canvas id="mnemonic-canvas"></canvas>
<!-- DOM 里只有一个 canvas 元素，没有任何文字 -->
```

恶意扩展读不到任何有意义的内容。

### 2. 对抗自动化 OCR

在 canvas 绘制时可以叠加：
- **随机噪点** — 在字符周围散布随机像素
- **轻微扭曲** — 对字符做微小的仿射变换
- **干扰线** — 在文字上叠加随机曲线

这些手段对人眼几乎无影响，但会显著降低 OCR 识别率。

### 3. 可嵌入水印

在 canvas 里叠加半透明水印（如当前时间戳、账户地址后四位），用户截图后可以溯源，也能起到心理威慑作用。

```
助记词内容
                    0x...1234  2024-01-15 14:32
```

### 4. 防 DevTools 直接查看

Canvas 的内容是像素数据，DevTools Elements 面板里看不到任何文字，需要额外调用 `getImageData` 才能分析像素。

---

## Canvas 的局限

### 1. 防不住用户自己截图

用户主动截图、手机拍屏，canvas 和明文没有任何区别。这是所有方案的共同局限，不是 canvas 特有的问题。

### 2. `getImageData` 仍可提取像素

有足够权限的脚本可以调用：

```js
const ctx = canvas.getContext('2d');
const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
// 拿到原始像素，配合 OCR 仍可识别（但比直接读 DOM 难得多）
```

不过这需要同源脚本权限，恶意扩展的 content script 通常无法跨域读取 canvas 像素（受 CORS 限制）。

### 3. 无障碍访问（Accessibility）受损

屏幕阅读器无法读取 canvas 内容，对视障用户不友好。需要额外处理（如 `aria-label`，但加了又暴露了文字）。

### 4. 实现成本更高

需要手动处理字体加载、DPI 适配（`devicePixelRatio`）、响应式布局，比直接渲染 HTML 复杂。

---

## 对比总结

| 维度 | 明文 DOM | Canvas 渲染 |
|---|---|---|
| 恶意扩展读取 DOM | ❌ 直接可读 | ✅ 无明文节点 |
| 自动化 OCR | ❌ 100% 识别 | ⚠️ 加噪后识别率下降 |
| 用户手动截图 | ❌ 可读 | ❌ 同样可读 |
| DevTools 查看 | ❌ 直接可见 | ✅ 只有像素 |
| 水印溯源 | ⚠️ 可做但易去除 | ✅ 嵌入像素难去除 |
| 无障碍支持 | ✅ 原生支持 | ❌ 需额外处理 |
| 实现复杂度 | 低 | 中 |
| 防屏幕录制 | ❌ | ❌ |

---

## 结论

Canvas 方案主要防范的是**自动化攻击**（恶意扩展、XSS 脚本、自动化截图流水线），对这类威胁有实质性的阻断效果。

对于**用户主动泄露**（截图分享、拍屏）无能为力，这不是技术问题，是用户行为问题。

对于面向普通用户的钱包产品，Canvas 渲染是值得实现的防护层，配合水印可以进一步提升安全感知。
