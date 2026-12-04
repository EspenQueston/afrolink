import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Re-runs a data loader whenever the mobile app returns to the foreground
 * or (on web preview) when the browser tab/window regains focus.
 * Keeps mobile screens automatically synchronized with changes made on Web.
 */
export function useLiveForegroundSync(onSync: () => void | Promise<void>): void {
  const ref = useRef(onSync);
  ref.current = onSync;

  useEffect(() => {
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void ref.current();
      }
    });

    if (Platform.OS !== 'web') {
      return () => appSub.remove();
    }

    const win = globalThis as unknown as {
      addEventListener?: (evt: string, fn: () => void) => void;
      removeEventListener?: (evt: string, fn: () => void) => void;
    };
    const doc = (globalThis as unknown as {
      document?: {
        visibilityState?: string;
        addEventListener?: (evt: string, fn: () => void) => void;
        removeEventListener?: (evt: string, fn: () => void) => void;
      };
    }).document;

    const handleFocus = () => {
      void ref.current();
    };
    const handleVisibility = () => {
      if (doc?.visibilityState === 'visible') {
        void ref.current();
      }
    };

    win.addEventListener?.('focus', handleFocus);
    doc?.addEventListener?.('visibilitychange', handleVisibility);

    return () => {
      appSub.remove();
      win.removeEventListener?.('focus', handleFocus);
      doc?.removeEventListener?.('visibilitychange', handleVisibility);
    };
  }, []);
}
