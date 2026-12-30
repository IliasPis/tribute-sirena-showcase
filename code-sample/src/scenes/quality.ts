/** What the browser tells about the device. A value that it does not reveal is left out. */
export interface Signals {
  readonly reducedMotion: boolean;
  readonly saveData: boolean;
  readonly webgl: "hardware" | "software" | "none";
  /** Gigabytes, in the rough steps that browsers report */
  readonly memory?: number;
  readonly cores?: number;
}

export type Quality = "still" | "light" | "full";

export interface Choice {
  readonly quality: Quality;
  readonly reason: string;
}

/**
 * Chooses between the 3D scene and a still picture.
 *
 * The wishes of the visitor come first and the abilities of the device second. Missing
 * information is no reason to refuse a scene, but it is a reason to start with the light version.
 */
export function chooseQuality(signals: Signals): Choice {
  const { reducedMotion, saveData, webgl, memory, cores } = signals;

  const still = (reason: string): Choice => ({ quality: "still", reason });
  const light = (reason: string): Choice => ({ quality: "light", reason });

  if (reducedMotion) return still("The visitor prefers less motion.");
  if (saveData) return still("The visitor saves data.");
  if (webgl === "none") return still("The browser cannot draw in 3D.");
  if (webgl === "software") return still("The processor would have to draw every frame.");
  if (memory !== undefined && memory < 2) return still("The device has little memory.");

  if (memory === undefined || cores === undefined) return light("The browser does not describe the device.");
  if (memory < 8 || cores < 6) return light("The device is of medium strength.");
  return { quality: "full", reason: "The device is strong enough." };
}

/** The parts of a browser window that are read here. Some browsers have only a few of them. */
export interface BrowserWindow {
  readonly matchMedia: (query: string) => { readonly matches: boolean };
  readonly navigator: {
    readonly connection?: { readonly saveData?: boolean };
    readonly deviceMemory?: number;
    readonly hardwareConcurrency?: number;
  };
  readonly document: { createElement(name: "canvas"): Pick<HTMLCanvasElement, "getContext"> };
}

export function readSignals({ matchMedia, navigator, document }: BrowserWindow): Signals {
  return {
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: navigator.connection?.saveData ?? false,
    webgl: testWebGL(() => document.createElement("canvas")),
    ...(navigator.deviceMemory !== undefined && { memory: navigator.deviceMemory }),
    ...(navigator.hardwareConcurrency !== undefined && { cores: navigator.hardwareConcurrency }),
  };
}

/** Asks for a context that is fast first, and then for any context at all. */
function testWebGL(createCanvas: () => Pick<HTMLCanvasElement, "getContext">): Signals["webgl"] {
  for (const onlyIfFast of [true, false]) {
    // A canvas that has refused a context once gives the same answer again, so each attempt needs a new one.
    const context = createCanvas().getContext("webgl2", { failIfMajorPerformanceCaveat: onlyIfFast });
    if (context) {
      // Browsers allow only a few contexts at the same time. This one has done its work.
      context.getExtension("WEBGL_lose_context")?.loseContext();
      return onlyIfFast ? "hardware" : "software";
    }
  }
  return "none";
}
