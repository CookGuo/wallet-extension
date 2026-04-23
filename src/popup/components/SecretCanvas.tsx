import React, { useEffect, useRef } from 'react';

interface WordCanvasProps {
  word: string;
  index: number;        // 1-based
  addressHint?: string;
  addressIndex?: number;
}

const MNEMONIC_WORD_W = 148;
const MNEMONIC_WORD_H = 56;
const PRIVATE_KEY_CANVAS_W = 320;
const PRIVATE_KEY_CANVAS_H = 180;

const WordCanvas = React.memo(function WordCanvas({
  word, index, addressHint, addressIndex,
}: WordCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;

    // 精确对应 CSS 尺寸 × dpr，保证 1:1 映射不模糊
    canvas.width = MNEMONIC_WORD_W * dpr;
    canvas.height = MNEMONIC_WORD_H * dpr;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawMnemonicWord(ctx, word, index, dpr, addressHint, addressIndex);
  }, [word, index, addressHint, addressIndex]);

  return (
    <div
      className="flex items-center justify-center rounded-2xl overflow-hidden border border-white/10 bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent shadow-[0_10px_30px_rgba(0,0,0,0.22)] backdrop-blur-[2px]"
      style={{ width: MNEMONIC_WORD_W, height: MNEMONIC_WORD_H }}
    >
      <canvas
        ref={ref}
        style={{
          width: MNEMONIC_WORD_W,
          height: MNEMONIC_WORD_H,
          userSelect: 'none',
          display: 'block',
        }}
      />
    </div>
  );
});

interface SecretCanvasProps {
  text: string;
  type: 'mnemonic' | 'privateKey';
  addressHint?: string;
}

export default function SecretCanvas({ text, type, addressHint }: SecretCanvasProps) {
  if (type === 'privateKey') {
    return <PrivateKeyCanvas text={text} addressHint={addressHint} />;
  }

  const words = text.split(' ');

  return (
    <div
      className="rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top,rgba(129,140,248,0.14),transparent_38%),linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.32)]"
    >
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-indigo-200/70">Recovery Phrase</p>
          <p className="mt-1 text-sm text-white/70">请离线保存，按顺序抄写 12 个单词</p>
        </div>
        <div className="rounded-full border border-indigo-300/20 bg-indigo-400/10 px-3 py-1 text-xs font-medium text-indigo-100">
          {words.length} words
        </div>
      </div>

      <div className="grid gap-3" style={{
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      }}>
        {words.map((w, i) => (
          <WordCanvas
            key={i}
            word={w}
            index={i + 1}
            addressHint={addressHint}
            addressIndex={i}
          />
        ))}
      </div>
    </div>
  );
}

// ── 绘制函数 ────────────────────────────────────────────────────────────────

function drawMnemonicWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  index: number,
  dpr: number,
  addressHint?: string,
  addressIndex?: number,
) {
  const W = MNEMONIC_WORD_W * dpr;
  const H = MNEMONIC_WORD_H * dpr;
  const fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, 'rgba(129,140,248,0.14)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.02)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(18 * dpr, H - 0.5 * dpr);
  ctx.lineTo(W - 18 * dpr, H - 0.5 * dpr);
  ctx.stroke();

  ctx.fillStyle = 'rgba(139,92,246,0.92)';
  ctx.beginPath();
  roundedPath(ctx, 10 * dpr, 12 * dpr, 30 * dpr, 24 * dpr, 8 * dpr);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${12 * dpr}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(`${index}`, 25 * dpr, 24 * dpr);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5f7ff';
  ctx.font = `600 ${16 * dpr}px ${fontFamily}`;
  ctx.fillText(word, 50 * dpr, 27 * dpr);

  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.font = `${8 * dpr}px ${fontFamily}`;
  ctx.fillText(`slot ${String(index).padStart(2, '0')}`, 50 * dpr, 41 * dpr);

  if (addressHint && addressIndex !== undefined && addressIndex % 4 === 0) {
    ctx.font = `${8 * dpr}px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillText(addressHint.slice(0, 6), W - 38 * dpr, 41 * dpr);
  }

  for (let n = 0; n < 5; n += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.035})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, dpr, dpr);
  }
}

function PrivateKeyCanvas({
  text,
  addressHint,
}: {
  text: string;
  addressHint?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = PRIVATE_KEY_CANVAS_W * dpr;
    canvas.height = PRIVATE_KEY_CANVAS_H * dpr;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawPrivateKeyPanel(ctx, text, dpr, addressHint);
  }, [text, addressHint]);

  return (
    <div className="rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(239,68,68,0.16),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(129,140,248,0.14),transparent_40%),linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.32)]">
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-red-200/70">Private Key</p>
          <p className="mt-1 text-sm text-white/70">整块展示，避免字符拆分造成视觉噪音</p>
        </div>
        <div className="rounded-full border border-red-300/20 bg-red-400/10 px-3 py-1 text-xs font-medium text-red-100">
          sensitive
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <canvas
          ref={ref}
          style={{
            width: '100%',
            height: PRIVATE_KEY_CANVAS_H,
            display: 'block',
            userSelect: 'none',
          }}
        />
      </div>
    </div>
  );
}

function drawPrivateKeyPanel(
  ctx: CanvasRenderingContext2D,
  text: string,
  dpr: number,
  addressHint?: string,
) {
  const W = PRIVATE_KEY_CANVAS_W * dpr;
  const H = PRIVATE_KEY_CANVAS_H * dpr;
  const fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  const normalized = text.startsWith('0x') ? text : `0x${text}`;
  const rows = normalized.match(/.{1,16}/g) ?? [normalized];

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, 'rgba(255,255,255,0.03)');
  bg.addColorStop(0.5, 'rgba(255,255,255,0.01)');
  bg.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(248,113,113,0.12)';
  ctx.fillRect(0, 0, W, 42 * dpr);

  ctx.fillStyle = '#fca5a5';
  ctx.font = `700 ${10 * dpr}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('PRIVATE KEY', 16 * dpr, 21 * dpr);

  if (addressHint) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillText(addressHint, W - 16 * dpr, 21 * dpr);
    ctx.textAlign = 'left';
  }

  ctx.font = `600 ${17 * dpr}px ${fontFamily}`;
  ctx.fillStyle = '#f8fafc';
  rows.forEach((row, index) => {
    ctx.fillText(row, 16 * dpr, (66 + index * 24) * dpr);
  });

  ctx.font = `${9 * dpr}px ${fontFamily}`;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillText('offline only · never share · never screenshot', 16 * dpr, (H - 16 * dpr));

  for (let n = 0; n < 24; n += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.025})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, dpr, dpr);
  }
}

function roundedPath(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
