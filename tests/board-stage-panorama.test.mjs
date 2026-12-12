import test from 'node:test';
import assert from 'node:assert/strict';
import { installStagePanorama } from '../public/board-fighting/stage-panorama.mjs';

test('widescreen shows additional world space while sprites and partial gauges retain their aspect', t => {
  let onResize;
  let disconnected = false;
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    constructor(callback) { onResize = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  t.after(() => {
    if (previous) globalThis.ResizeObserver = previous;
    else delete globalThis.ResizeObserver;
  });
  const calls = {};
  const gl = {
    FRAMEBUFFER: 1, DRAW_FRAMEBUFFER: 2, drawingBufferWidth: 1280, drawingBufferHeight: 720,
    getUniformLocation: () => ({}),
    uniformMatrix4fv: (_location, _transpose, matrix) => { calls.matrix = [...matrix]; },
    viewport: (...args) => { calls.viewport = args; },
    bindFramebuffer() {},
    scissor: (...args) => { calls.scissor = args; }
  };
  const originalViewport = gl.viewport;
  const bounds = {width: 852, height: 393};
  const canvas = {
    style: {removeProperty() { delete this.objectFit; }},
    getContext: () => gl,
    getBoundingClientRect: () => bounds
  };
  const controller = new AbortController();
  const originalGetContext = canvas.getContext;
  installStagePanorama(canvas, controller.signal);
  canvas.getContext('webgl2');
  const projection = gl.getUniformLocation({}, 'projection');
  const model = gl.getUniformLocation({}, 'modelview');
  const matrix = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, .5,0,0,1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, {});
  gl.viewport(0, 0, 1280, 720);
  gl.viewport(160, 0, 960, 720);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  assert.deepEqual(calls.viewport, [0,0,1280,720]);
  assert.equal(canvas.style.objectFit, 'fill');
  gl.bindFramebuffer(gl.FRAMEBUFFER, {});
  gl.viewport(0, 0, 1280, 720);
  gl.uniformMatrix4fv(projection, false, matrix);
  const scale = (960 / 720) / (852 / 393);
  assert.ok(Math.abs(calls.matrix[0] - scale) < 1e-6);
  assert.ok(Math.abs(calls.matrix[12] - scale / 2) < 1e-6);
  assert.equal(matrix[0], 1);
  assert.equal(calls.matrix[5], 1);
  gl.scissor(0, 40, 1280, 10);
  assert.deepEqual(calls.scissor, [0,40,1280,10]);
  gl.scissor(320, 40, 320, 10);
  const left = Math.round(640 - 320 * scale);
  assert.deepEqual(calls.scissor, [left,40,640-left,10]);
  gl.uniformMatrix4fv(model, false, matrix);
  assert.deepEqual(calls.matrix, [...matrix]);
  bounds.width = 393;
  bounds.height = 852;
  onResize();
  assert.equal(canvas.style.objectFit, 'contain');
  gl.uniformMatrix4fv(projection, false, matrix);
  assert.deepEqual(calls.matrix, [...matrix]);
  controller.abort();
  assert.equal(gl.viewport, originalViewport);
  assert.equal(canvas.getContext, originalGetContext);
  assert.equal(disconnected, true);
  assert.equal(canvas.style.objectFit, undefined);
});
