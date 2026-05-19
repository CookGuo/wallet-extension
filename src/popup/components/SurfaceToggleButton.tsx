import React, { useState } from 'react';
import { bgAPI } from '../utils/messaging';
import { isSidePanelSurface } from '../utils/surface';

type Props = {
  compact?: boolean;
  className?: string;
  closePopupOnSwitch?: boolean;
};

export default function SurfaceToggleButton({
  compact = false,
  className = '',
  closePopupOnSwitch = true,
}: Props) {
  const [loading, setLoading] = useState(false);
  const isSidePanel = isSidePanelSurface();
  const targetSurface = isSidePanel ? 'popup' : 'sidepanel';
  const label = isSidePanel ? '切到弹窗' : '切到侧栏';

  const handleSwitch = async () => {
    setLoading(true);
    try {
      if (targetSurface === 'sidepanel') {
        const openWindowPromise = chrome.windows.getLastFocused({ windowTypes: ['normal'] });
        await bgAPI.setUiSurface(targetSurface, false);
        const win = await openWindowPromise;
        if (win?.id != null) {
          await chrome.sidePanel.open({ windowId: win.id });
        }
      } else {
        await bgAPI.setUiSurface(targetSurface);
        if (!isSidePanel && closePopupOnSwitch) {
          window.close();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const baseClass = compact
    ? 'inline-flex items-center justify-center rounded-full border px-3 py-1 text-[11px] font-medium transition-colors'
    : 'inline-flex items-center justify-center rounded-xl border px-4 py-2 text-sm font-medium transition-colors';

  return (
    <button
      className={`${baseClass} ${isSidePanel
        ? 'bg-white/8 border-white/15 text-white/70 hover:bg-white/12'
        : 'bg-indigo-500/15 border-indigo-400/25 text-indigo-200 hover:bg-indigo-500/25'} ${className}`}
      onClick={handleSwitch}
      disabled={loading}
    >
      {loading ? '切换中...' : label}
    </button>
  );
}
