/**
 * Keyboard, mouse, and touch input state + listener binding for the arena canvas.
 * Extracted from IsoArenaCanvas.tsx (area 7 in docs/REFACTOR_MAP.md).
 */

import type { GameState } from './rules.ts';

export interface TouchPoint {
  readonly identifier: number;
  readonly clientX: number;
  readonly clientY: number;
}

export interface CanvasInputState {
  keysHeld: Set<string>;
  keysJustPressed: Set<string>;
  mouseDown: boolean;
  mouseJustPressed: boolean;
  pointerScreenX: number;
  pointerScreenY: number;
  /** True when a desktop mouse cursor is actively aiming; false on touch so stopping doesn't snap facing. */
  pointerAimActive: boolean;
  /** Touch identifier currently holding the right-side shoot gesture, or null. */
  activeTouchId: number | null;
}

export function createCanvasInput(initialX: number, initialY: number): CanvasInputState {
  return {
    keysHeld: new Set<string>(),
    keysJustPressed: new Set<string>(),
    mouseDown: false,
    mouseJustPressed: false,
    pointerScreenX: initialX,
    pointerScreenY: initialY,
    pointerAimActive: false,
    activeTouchId: null,
  };
}

export function clearCanvasInput(input: CanvasInputState): void {
  input.keysHeld.clear();
  input.keysJustPressed.clear();
  input.mouseDown = false;
  input.mouseJustPressed = false;
  input.activeTouchId = null;
}

/**
 * Maps raw joystick thumb offset (dx, dy) to visual knob position and smooth normalized movement.
 * Applies a radial deadzone and gentle response curve so micro-jitter near center is ignored
 * while slow walking and full-speed movement both feel fluid.
 */
export function mapJoystickVector(
  dx: number,
  dy: number,
  radius: number,
  deadzone = 0.14
): { knobX: number; knobY: number; moveX: number; moveY: number } {
  const dist = Math.hypot(dx, dy);
  if (dist <= 1e-6 || radius <= 0) {
    return { knobX: 0, knobY: 0, moveX: 0, moveY: 0 };
  }
  const clampedDist = Math.min(dist, radius);
  const ux = dx / dist;
  const uy = dy / dist;
  const knobX = ux * clampedDist;
  const knobY = uy * clampedDist;
  const norm = clampedDist / radius;
  if (norm <= deadzone) {
    return { knobX, knobY, moveX: 0, moveY: 0 };
  }
  const remapped = (norm - deadzone) / (1 - deadzone);
  const curved = Math.pow(remapped, 1.3);
  return {
    knobX,
    knobY,
    moveX: ux * curved,
    moveY: uy * curved,
  };
}

export interface FloatingJoystickBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Floating + Follow virtual joystick step:
 * If the thumb drifts past `radius`, the joystick base smoothly slides behind it so reversing
 * direction is always instant without needing to drag all the way back across the screen.
 */
export function updateFloatingJoystick(
  originX: number,
  originY: number,
  pointerX: number,
  pointerY: number,
  radius: number,
  deadzone = 0.14,
  bounds?: FloatingJoystickBounds
): {
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  moveX: number;
  moveY: number;
} {
  let nextOriginX = originX;
  let nextOriginY = originY;
  const dx = pointerX - originX;
  const dy = pointerY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > radius && radius > 0) {
    nextOriginX = pointerX - (dx / dist) * radius;
    nextOriginY = pointerY - (dy / dist) * radius;
    if (bounds) {
      nextOriginX = Math.max(bounds.minX, Math.min(bounds.maxX, nextOriginX));
      nextOriginY = Math.max(bounds.minY, Math.min(bounds.maxY, nextOriginY));
    }
  }
  const mapped = mapJoystickVector(
    pointerX - nextOriginX,
    pointerY - nextOriginY,
    radius,
    deadzone
  );
  return {
    originX: nextOriginX,
    originY: nextOriginY,
    ...mapped,
  };
}

/**
 * Multi-touch safe touchstart: tracks the right-side shooting finger by identifier so a left-thumb
 * virtual joystick touch never blocks or hijacks tap-to-shoot.
 */
export function handleCanvasTouchStart(
  input: CanvasInputState,
  changedTouches: ArrayLike<TouchPoint>,
  viewW: number
): void {
  input.pointerAimActive = false;
  if (input.activeTouchId !== null) return;
  for (let i = 0; i < changedTouches.length; i++) {
    const t = changedTouches[i];
    if (t.clientX >= viewW * 0.45) {
      input.activeTouchId = t.identifier;
      input.pointerScreenX = t.clientX;
      input.pointerScreenY = t.clientY;
      input.mouseDown = true;
      input.mouseJustPressed = true;
      return;
    }
  }
}

/** Multi-touch safe touchmove: only updates aim from the active shooting touch. */
export function handleCanvasTouchMove(
  input: CanvasInputState,
  changedTouches: ArrayLike<TouchPoint>
): void {
  if (input.activeTouchId === null) return;
  for (let i = 0; i < changedTouches.length; i++) {
    const t = changedTouches[i];
    if (t.identifier === input.activeTouchId) {
      input.pointerScreenX = t.clientX;
      input.pointerScreenY = t.clientY;
      return;
    }
  }
}

/** Multi-touch safe touchend/touchcancel: releases shooting only when the tracked finger lifts. */
export function handleCanvasTouchEnd(
  input: CanvasInputState,
  changedTouches: ArrayLike<TouchPoint>
): void {
  if (input.activeTouchId === null) return;
  for (let i = 0; i < changedTouches.length; i++) {
    if (changedTouches[i].identifier === input.activeTouchId) {
      input.activeTouchId = null;
      input.mouseDown = false;
      input.pointerAimActive = false;
      return;
    }
  }
}

/**
 * [R] restarts only from Pause or Game Over — never during active gameplay, where R sits right
 * next to E and W and an accidental tap would wipe an entire wedding run.
 */
export function shouldRestartOnKeyR(gameState: GameState): boolean {
  return gameState === 'paused' || gameState === 'gameover';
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
