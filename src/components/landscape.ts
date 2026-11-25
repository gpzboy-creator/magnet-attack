import { useEffect, useState } from 'react';
import { shouldAskToRotate } from '../game/orientation.ts';

/** True while a touch device is held upright (see src/game/orientation.ts). */
export function useAskToRotate(): boolean {
  const read = () =>
    typeof window !== 'undefined' &&
    shouldAskToRotate({
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
      width: window.innerWidth,
      height: window.innerHeight,
    });
  const [ask, setAsk] = useState(read);
  useEffect(() => {
    const update = () => setAsk(read());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return ask;
}

/**
 * On a touch device, go full screen and lock to landscape. Must run inside a tap (the start button).
 * Works on Android Chrome; iOS Safari has no orientation lock, so there the rotate screen does the job.
 * Every failure is ignored: the game still runs, the rotate screen still shows when upright.
 */
export async function tryLockLandscape(): Promise<void> {
  if (!window.matchMedia?.('(pointer: coarse)').matches) return;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await orientation?.lock?.('landscape');
  } catch {
    /* not supported (iOS, desktop) or refused */
  }
}
