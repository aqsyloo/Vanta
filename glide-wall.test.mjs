import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hook = registerHooks({
  resolve(spec, ctx, next) {
    return next(spec === "./motion" ? "./motion.ts" : spec, ctx);
  },
});
const { mountPulse } = await import("./src/pulseWall.ts");
hook.deregister();

test("Only visible live wallpapers retain the shared worker", (t) => {
  const timers = new Map(), events = new Map(), sources = [];
  let started = 0, ended = 0, seq = 0;
  const noop = () => {};
  const stubs = {
    Worker: class {
      constructor() { started++ }
      postMessage() {}
      terminate() { ended++ }
    },
    Image: class { set src(path) { sources.push(path) } },
    ResizeObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class {
      constructor(cb) { this.cb = cb }
      observe(c) { events.set(c, visible => this.cb([{isIntersecting:visible}])) }
      disconnect() {}
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: noop,
    clearTimeout: id => timers.delete(id),
    document: new EventTarget(),
    window: Object.assign(new EventTarget(), {
      Worker: true, OffscreenCanvas: true,
      setTimeout(cb) { timers.set(++seq, cb); return seq },
    }),
  };
  for (const [key, stub] of Object.entries(stubs)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
    globalThis[key] = stub;
  }
  const canvas = () => ({
    clientWidth: 480, clientHeight: 360,
    getContext() {
      return { canvas: this, fillRect: noop, createRadialGradient: () => ({addColorStop: noop}) };
    },
  });
  const mount = (c, paused, small) => mountPulse(c, 53, paused, small, 60, 1, false);
  const a = canvas(), b = canvas();
  const thumb = mount(a, false, true);
  assert.deepEqual(sources, []);
  events.get(a)(true);
  assert.deepEqual(sources, ["continuum/scene53.webp"]);
  const scene = mount(b, true, false);
  assert.equal(started, 0);
  scene.setPaused(false);
  const other = mount(canvas(), false, false);
  assert.equal(started, 1);
  events.get(b)(false);
  assert.equal(timers.size, 0);
  other.dispose();
  assert.equal(timers.size, 1);
  events.get(b)(true);
  assert.equal(timers.size, 0);
  assert.equal(started, 1);
  scene.setPaused(true);
  scene.dispose();
  thumb.dispose();
  assert.equal(timers.size, 1);
  for (const expire of timers.values()) expire();
  assert.equal(ended, 1);
});
