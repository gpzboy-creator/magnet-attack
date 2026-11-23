/**
 * Browser DOM event listeners (keyboard, mouse, touch, focus/visibility) for the game canvas.
 * Delegates all state mutations and gesture math to pure helpers in `src/game/canvasInput.ts`.
 */
import {
  clearCanvasInput,
  createCanvasInput,
  handleCanvasTouchEnd,
  handleCanvasTouchMove,
  handleCanvasTouchStart,
  type CanvasInputState,
} from '../game/canvasInput';

export { clearCanvasInput };

export function attachCanvasInput(
  canvas: HTMLCanvasElement,
  getViewW: () => number,
  initialX: number,
  initialY: number
): { input: CanvasInputState; detach: () => void } {
  const input = createCanvasInput(initialX, initialY);
  const clearInputs = () => clearCanvasInput(input);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) e.preventDefault();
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
    input.pointerAimActive = true;
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) {
      input.mouseDown = true;
      input.mouseJustPressed = true;
      input.pointerAimActive = true;
    }
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) input.mouseDown = false;
  };

  const onTouchStart = (e: TouchEvent) => {
    handleCanvasTouchStart(input, e.changedTouches, getViewW());
  };

  const onTouchMove = (e: TouchEvent) => {
    handleCanvasTouchMove(input, e.changedTouches);
  };

  const onTouchEnd = (e: TouchEvent) => {
    handleCanvasTouchEnd(input, e.changedTouches);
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
