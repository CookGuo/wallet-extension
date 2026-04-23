import React, { useRef } from 'react';

interface MnemonicGridProps {
  wordCount: number;
  words: string[];
  onChange?: (words: string[]) => void;
  readOnly?: boolean;
}

export default function MnemonicGrid({
  wordCount,
  words,
  onChange,
  readOnly = false,
}: MnemonicGridProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, value: string) => {
    const trimmed = value.trim();
    if (trimmed.includes(' ')) {
      const pasted = trimmed.split(/\s+/).slice(0, wordCount);
      const next = [...words];
      pasted.forEach((word, offset) => {
        if (index + offset < wordCount) next[index + offset] = word.toLowerCase();
      });
      onChange?.(next);
      const focusIdx = Math.min(index + pasted.length, wordCount - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...words];
    next[index] = value.toLowerCase();
    onChange?.(next);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === ' ' || event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
    if (event.key === 'Backspace' && words[index] === '') {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
      {Array.from({ length: wordCount }, (_, index) => (
        <div key={index} className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-white/30 text-xs select-none pointer-events-none">
            {index + 1}.
          </span>
          <input
            ref={(element) => { inputRefs.current[index] = element; }}
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            readOnly={readOnly}
            className={`w-full bg-white/10 border rounded-lg pl-6 pr-2 py-2 text-white text-xs font-mono focus:outline-none transition-colors ${
              readOnly
                ? 'border-white/10 cursor-default select-all'
                : 'border-white/20 focus:border-indigo-400'
            } ${
              words[index] && !readOnly ? 'border-indigo-500/40 bg-indigo-500/10' : ''
            }`}
            value={words[index] ?? ''}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            placeholder="word"
          />
        </div>
      ))}
    </div>
  );
}
