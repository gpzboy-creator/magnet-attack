import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearCanvasInput,
  createCanvasInput,
  handleCanvasTouchEnd,
  handleCanvasTouchMove,
  handleCanvasTouchStart,
  shouldRestartOnKeyR,
} from './canvasInput.ts';

test('multi-touch: right-side shoot touch works while left-side joystick touch is active', () => {
  const input = createCanvasInput(500, 300);
  const viewW = 1000;

  // Finger 1 touches left side (joystick area) — must not start shooting or hijack aim
  handleCanvasTouchStart(input, [{ identifier: 1, clientX: 120, clientY: 500 }], viewW);
  assert.equal(input.mouseDown, false);
  assert.equal(input.activeTouchId, null);
  assert.equal(input.pointerScreenX, 500);

  // Finger 2 taps right side — starts shooting and tracks finger 2
  handleCanvasTouchStart(input, [{ identifier: 2, clientX: 780, clientY: 260 }], viewW);
  assert.equal(input.mouseDown, true);
  assert.equal(input.mouseJustPressed, true);
  assert.equal(input.activeTouchId, 2);
  assert.equal(input.pointerScreenX, 780);
  assert.equal(input.pointerScreenY, 260);

  // Moving finger 1 (joystick) does not alter aim
  handleCanvasTouchMove(input, [{ identifier: 1, clientX: 180, clientY: 480 }]);
  assert.equal(input.pointerScreenX, 780);
  assert.equal(input.pointerScreenY, 260);

  // Moving finger 2 updates aim
  handleCanvasTouchMove(input, [{ identifier: 2, clientX: 820, clientY: 290 }]);
  assert.equal(input.pointerScreenX, 820);
  assert.equal(input.pointerScreenY, 290);

  // Lifting finger 1 does NOT stop finger 2 from shooting
  handleCanvasTouchEnd(input, [{ identifier: 1, clientX: 180, clientY: 480 }]);
  assert.equal(input.mouseDown, true);
  assert.equal(input.activeTouchId, 2);

  // Lifting finger 2 stops shooting cleanly (even if another finger is still down)
  handleCanvasTouchEnd(input, [{ identifier: 2, clientX: 820, clientY: 290 }]);
  assert.equal(input.mouseDown, false);
  assert.equal(input.activeTouchId, null);
});

test('clearCanvasInput resets tracked touch and button state', () => {
  const input = createCanvasInput(400, 200);
  handleCanvasTouchStart(input, [{ identifier: 7, clientX: 700, clientY: 300 }], 1000);
  input.keysHeld.add('KeyW');
  input.keysJustPressed.add('KeyW');

  clearCanvasInput(input);
  assert.equal(input.mouseDown, false);
  assert.equal(input.mouseJustPressed, false);
  assert.equal(input.activeTouchId, null);
  assert.equal(input.keysHeld.size, 0);
  assert.equal(input.keysJustPressed.size, 0);
});

test('KeyR only restarts on paused or gameover, never during active gameplay', () => {
  assert.equal(shouldRestartOnKeyR('playing'), false);
  assert.equal(shouldRestartOnKeyR('title'), false);
  assert.equal(shouldRestartOnKeyR('paused'), true);
  assert.equal(shouldRestartOnKeyR('gameover'), true);
});
