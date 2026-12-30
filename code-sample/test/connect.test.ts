import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { connect } from "../src/scenes/connect.ts";
import { SceneDirector } from "../src/scenes/director.ts";

type Callback = (entries: { isIntersecting: boolean }[]) => void;

class FakeObserver {
  static all: FakeObserver[] = [];
  connected = false;
  readonly callback: Callback;
  readonly margin: string;

  constructor(callback: Callback, { rootMargin }: { rootMargin: string }) {
    this.callback = callback;
    this.margin = rootMargin;
    FakeObserver.all.push(this);
  }

  observe(): void {
    this.connected = true;
  }

  disconnect(): void {
    this.connected = false;
  }
}

const original = globalThis.IntersectionObserver;
beforeEach(() => {
  FakeObserver.all = [];
  globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
});
afterEach(() => {
  globalThis.IntersectionObserver = original;
});

test("the page tells the director what happens, until the connection ends", async () => {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const log: string[] = [];
  const scene = {
    play: () => log.push("play"),
    pause: () => log.push("pause"),
    dispose: () => log.push("dispose"),
  };
  const director = new SceneDirector(async () => scene);

  const disconnect = connect({} as Element, director, page as unknown as Document);
  const [near, visible] = FakeObserver.all;
  assert.ok(near && visible);
  assert.notEqual(near.margin, visible.margin);

  near.callback([{ isIntersecting: true }]);
  await new Promise((resolve) => setImmediate(resolve));
  // Several changes can arrive together. The last one is the present state.
  visible.callback([{ isIntersecting: false }, { isIntersecting: true }]);
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  assert.deepEqual(log, ["play", "pause"]);

  disconnect();
  assert.deepEqual(log, ["play", "pause", "dispose"]);
  director.update = () => assert.fail("The page is still connected.");
  page.dispatchEvent(new Event("visibilitychange"));
  assert.ok(FakeObserver.all.every((observer) => !observer.connected));
});
