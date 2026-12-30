import assert from "node:assert/strict";
import { test } from "node:test";
import { type BrowserWindow, chooseQuality, readSignals, type Signals } from "../src/scenes/quality.ts";

const strong: Signals = { reducedMotion: false, saveData: false, webgl: "hardware", memory: 8, cores: 10 };

test("a strong device shows the full scene", () => {
  assert.equal(chooseQuality(strong).quality, "full");
});

test("the wishes of the visitor count more than the strength of the device", () => {
  assert.equal(chooseQuality({ ...strong, reducedMotion: true }).quality, "still");
  assert.equal(chooseQuality({ ...strong, saveData: true }).quality, "still");
});

test("a device that cannot draw the scene smoothly shows the picture", () => {
  assert.equal(chooseQuality({ ...strong, webgl: "none" }).quality, "still");
  assert.equal(chooseQuality({ ...strong, webgl: "software" }).quality, "still");
  assert.equal(chooseQuality({ ...strong, memory: 1 }).quality, "still");
});

test("missing information leads to the light scene, not to the picture", () => {
  const { memory: _, ...unknown } = strong;
  assert.equal(chooseQuality(unknown).quality, "light");
});

/** A browser that offers 3D only under certain conditions */
function browser(webgl: (onlyIfFast: boolean) => boolean, navigator: BrowserWindow["navigator"] = {}) {
  const log = { canvases: 0, released: 0 };
  const window = {
    matchMedia: (query: string) => ({ matches: query.includes("reduce") }),
    navigator,
    document: {
      createElement: () => {
        log.canvases++;
        return {
          getContext: (_: string, options: { failIfMajorPerformanceCaveat: boolean }) =>
            webgl(options.failIfMajorPerformanceCaveat)
              ? { getExtension: () => ({ loseContext: () => log.released++ }) }
              : null,
        };
      },
    },
  };
  return { window: window as unknown as BrowserWindow, log };
}

test("the signals are read from the browser, and the test context is released", () => {
  const { window, log } = browser(() => true, { hardwareConcurrency: 8, connection: { saveData: true } });

  assert.deepEqual(readSignals(window), { reducedMotion: true, saveData: true, webgl: "hardware", cores: 8 });
  assert.deepEqual(log, { canvases: 1, released: 1 });
});

test("drawing without a graphics card is recognised", () => {
  const { window, log } = browser((onlyIfFast) => !onlyIfFast);

  assert.equal(readSignals(window).webgl, "software");
  assert.deepEqual(log, { canvases: 2, released: 1 });
  assert.equal(readSignals(browser(() => false).window).webgl, "none");
});
