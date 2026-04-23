import React, { useEffect, useRef } from 'react';

interface WordCanvasProps {
  word: string;
  index: number;        // 1-based
  type: 'mnemonic' | 'privateKey';
  addressHint?: string;
  addressIndex?: number;
}

const WORD_W = 112;  // canvas CSS 宽度 (px)
const WORD_H = 46;  // canvas CSS 高度 (px)

const WordCanvas = React.memo(function WordCanvas({
  word, index, type, addressHint, addressIndex,
}: WordCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;

    // 精确对应 CSS 尺寸 × dpr，保证 1:1 映射不模糊
    canvas.width  = WORD_W * dpr;
    canvas.height = WORD_H * dpr;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (type === 'mnemonic') {
      drawMnemonicWord(ctx, word, index, dpr, addressHint, addressIndex);
    } else {
      drawPrivateKeyChar(ctx, word, dpr);
    }
  }, [word, index, type, addressHint, addressIndex]);

  return (
    <div
      className="bg-white/8 border border-white/10 flex items-center justify-center rounded-xl overflow-hidden"
      style={{ width: WORD_W, height: WORD_H }}
    >
      <canvas
        ref={ref}
        style={{
          width: WORD_W,
          height: WORD_H,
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
  const words = type === 'mnemonic'
    ? text.split(' ')
    : text.replace('0x', '').split('');

  return (
    <div className="grid gap-2" style={{
      gridTemplateColumns: type === 'mnemonic'
        ? 'repeat(auto-fill, minmax(112px, 1fr))'
        : 'repeat(auto-fill, minmax(16px, 1fr))',
    }}>
      {words.map((w, i) => (
        <WordCanvas
          key={i}
          word={w}
          index={i + 1}
          type={type}
          addressHint={addressHint}
          addressIndex={i}
        />
      ))}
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
  const W = WORD_W * dpr;
  const H = WORD_H * dpr;
  const fontFamily = 'Courier New, Courier, monospace';
  const fontSize = 13 * dpr;

  // 编号胶囊（紫色）
  const numX = 4 * dpr;
  const numY = (H - 20 * dpr) / 2;
  ctx.fillStyle = 'rgba(139,92,246,0.85)';
  ctx.beginPath();
  roundedPath(ctx, numX, numY, 22 * dpr, 20 * dpr, 5 * dpr);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${11 * dpr}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`${index}`, 9 * dpr, H / 2);

  // 单词
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e0e0f0';
  ctx.font = `${fontSize}px ${fontFamily}`;
  ctx.fillText(word, 32 * dpr, (H - fontSize) / 2);

  // 噪点防 OCR
  for (let n = 0; n < 2; n++) {
    ctx.fillStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  }

  // 水印（每 4 个词一次）
  if (addressHint && addressIndex !== undefined && addressIndex % 4 === 0) {
    ctx.font = `${7 * dpr}px ${fontFamily}`;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillText(addressHint.slice(0, 6), 4 * dpr, H - 10 * dpr);
  }
}

function drawPrivateKeyChar(ctx: CanvasRenderingContext2D, ch: string, dpr: number) {
  const W = 16 * dpr;
  const H = 32 * dpr;
  const fontFamily = 'Courier New, Courier, monospace';
  const fontSize = 13 * dpr;

  ctx.fillStyle = '#c8c8e0';
  ctx.font = `${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'top';
  ctx.fillText(ch, 1 * dpr, (H - fontSize) / 2);

  ctx.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.04})`;
  ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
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