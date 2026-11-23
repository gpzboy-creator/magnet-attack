/**
 * Timeouts that can all be cancelled at once on wave reset or unmount (moved out of IsoArenaCanvas.tsx as-is).
 * Lives in components/ because it uses the browser's window timers.
 */
export function createTimeoutPool(): { schedule(fn: () => void, delayMs: number): void; clearAll(): void } {
  let active: number[] = [];
  const schedule = (fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      active = active.filter((t) => t !== id);
      fn();
    }, delayMs);
    active.push(id);
  };
  const clearAll = () => {
    for (const id of active) window.clearTimeout(id);
    active = [];
  };
  return { schedule, clearAll };
}
