import { getUiConnection } from '../runtime';

export function useSesNavigate() {
  return async (to: string | number, options?: { replace?: boolean }) => {
    const ui = getUiConnection<{
      routerPush: (route: string) => Promise<unknown>;
      routerReplace: (route: string) => Promise<unknown>;
      routerBack: () => Promise<unknown>;
    }>();

    if (typeof to === 'number') {
      if (to === -1) {
        await ui.routerBack();
        return;
      }
      throw new Error(`Unsupported numeric navigation: ${to}`);
    }

    if (options?.replace) {
      await ui.routerReplace(to);
      return;
    }

    await ui.routerPush(to);
  };
}
