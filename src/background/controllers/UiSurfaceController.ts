import { getPersistentValue, setPersistentValue } from '../store/PersistentStore';
import type { UiSurfaceMode } from '../../shared/types';

const UI_SURFACE_KEY = 'wallet_ui_surface';

export class UiSurfaceController {
  private surface: UiSurfaceMode = 'sidepanel';

  async init(): Promise<void> {
    const saved = await getPersistentValue<UiSurfaceMode>(UI_SURFACE_KEY);
    this.surface = saved === 'popup' ? 'popup' : 'sidepanel';
    await this.setRuntimeMode(this.surface, false);
  }

  getSurface(): UiSurfaceMode {
    return this.surface;
  }

  async setSurface(surface: UiSurfaceMode, openTarget = true): Promise<void> {
    this.surface = surface;
    await setPersistentValue(UI_SURFACE_KEY, surface);
    await this.setRuntimeMode(surface, openTarget);
  }

  private async setRuntimeMode(surface: UiSurfaceMode, openTarget: boolean): Promise<void> {
    if (surface === 'popup') {
      await chrome.action.setPopup({ popup: 'popup.html' });
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
      await chrome.sidePanel.setOptions({ enabled: false });
      if (openTarget) {
        await chrome.action.openPopup();
      }
      return;
    }

    await chrome.sidePanel.setOptions({ enabled: true, path: 'sidepanel.html' });
    await chrome.action.setPopup({ popup: '' });
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    if (openTarget) {
      try {
        const win = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
        if (win?.id != null) {
          await chrome.sidePanel.open({ windowId: win.id });
        }
      } catch (error) {
        console.warn('[UiSurfaceController] failed to open surface:', error);
      }
    }
  }
}
