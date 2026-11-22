/**
 * Keyboard, mouse, and touch input state + listener binding for the arena canvas.
 * Extracted from IsoArenaCanvas.tsx (area 7 in docs/REFACTOR_MAP.md).
 */

export interface CanvasInputState {
  keysHeld: Set<string>;
  keysJustPressed: Set<string>;
  mouseDown: boolean;
  mouseJustPressed: boolean;
  pointerScreenX: number;
  pointerScreenY: number;
}

export function createCanvasInput(initialX: number, initialY: number): CanvasInputState {
  return {
    keysHeld: new Set<string>(),
    keysJustPressed: new Set<string>(),
    mouseDown: false,
    mouseJustPressed: false,
    pointerScreenX: initialX,
    pointerScreenY: initialY,
  };
}

export function clearCanvasInput(input: CanvasInputState): void {
  input.keysHeld.clear();
  input.keysJustPressed.clear();
  input.mouseDown = false;
  input.mouseJustPressed = false;
}

export function attachCanvasInput(
  canvas: HTMLCanvasElement,
  getViewW: () => number,
  initialX: number,
  initialY: number
): { input: CanvasInputState; detach: () => void } {
  const input = createCanvasInput(initialX, initialY);
  const clearInputs = () => clearCanvasInput(input);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    input.keysHeld.add(e.code);
    input.keysJustPressed.add(e.code);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    input.keysHeld.delete(e.code);
  };

  const onMouseMove = (e: MouseEvent) => {
    input.pointerScreenX = e.clientX;
    input.pointerScreenY = e.clientY;
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) {
      input.mouseDown = true;
      input.mouseJustPressed = true;
    }
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) input.mouseDown = false;
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length > 0) {
      const t = e.touches[0];
      input.pointerScreenX = t.clientX;
      input.pointerScreenY = t.clientY;
      // If touching on right half of screen without UI button, trigger photo snap
      if (t.clientX >= getViewW() * 0.45) {
        input.mouseDown = true;
        input.mouseJustPressed = true;
      }
    }
  };

  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 0) {
      const t = e.touches[0];
      input.pointerScreenX = t.clientX;
      input.pointerScreenY = t.clientY;
    }
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length === 0) {
      input.mouseDown = false;
    }
  };

  const onVisChange = () => {
    if (document.hidden) clearInputs();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', onVisChange);
  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchmove', onTouchMove, { passive: true });
  canvas.addEventListener('touchend', onTouchEnd, { passive: true });
  canvas.addEventListener('touchcancel', onTouchEnd, { passive: true });

  const detach = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', clearInputs);
    document.removeEventListener('visibilitychange', onVisChange);
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('touchmove', onTouchMove);
    canvas.removeEventListener('touchend', onTouchEnd);
    canvas.removeEventListener('touchcancel', onTouchEnd);
  };

  return { input, detach };
}
