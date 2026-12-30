/** A 3D scene, whatever library draws it. */
export interface Scene {
  play(): void;
  pause(): void;
  /** Gives back the memory of the graphics card. */
  dispose(): void;
}

export interface LoadOptions {
  /** Aborted as soon as the scene is no longer needed */
  readonly signal: AbortSignal;
  /** The scene calls this if the browser takes the graphics card away from it. */
  readonly onLost: () => void;
}

export type LoadScene = (options: LoadOptions) => Promise<Scene>;

/**
 * What the visitor gets. In every phase except "playing" and "paused", the page shows
 * the still picture, so there is never an empty area.
 */
export type Phase = "waiting" | "loading" | "playing" | "paused" | "failed";

/** What is known about the place of the scene on the page */
export interface Situation {
  /** Close enough to the visible area to begin loading */
  readonly near: boolean;
  /** At least partly inside the visible area */
  readonly visible: boolean;
  /** The browser tab is in front */
  readonly awake: boolean;
}

/**
 * Loads a scene when it comes near, plays it only while somebody can see it, and removes it when it is far away.
 *
 * Events arrive in any order: a visitor can scroll past a scene before it has been loaded, come back, and
 * change the tab in between. No event is therefore answered with an action of its own. Each one only updates
 * the situation, and then a single function compares what is there with what should be there.
 */
export class SceneDirector {
  readonly #load: LoadScene;
  readonly #onPhase: (phase: Phase) => void;
  #situation: Situation = { near: false, visible: false, awake: true };
  #phase: Phase = "waiting";
  #loading: AbortController | undefined;
  #scene: Scene | undefined;

  constructor(load: LoadScene, onPhase: (phase: Phase) => void = () => {}) {
    this.#load = load;
    this.#onPhase = onPhase;
  }

  get phase(): Phase {
    return this.#phase;
  }

  update(change: Partial<Situation>): void {
    this.#situation = { ...this.#situation, ...change };
    this.#settle();
  }

  /** For the moment when the visitor leaves the page */
  close(): void {
    this.update({ near: false, visible: false });
  }

  #settle(): void {
    // A broken scene is not requested again with every movement of the page.
    if (this.#phase === "failed") return;

    const { near, visible, awake } = this.#situation;
    if (!near && !visible) {
      this.#release();
      this.#enter("waiting");
    } else if (this.#scene) {
      const seen = visible && awake;
      if (seen && this.#phase !== "playing") this.#scene.play();
      if (!seen && this.#phase === "playing") this.#scene.pause();
      this.#enter(seen ? "playing" : "paused");
    } else if (!this.#loading) {
      void this.#start();
      this.#enter("loading");
    }
  }

  async #start(): Promise<void> {
    const loading = new AbortController();
    const { signal } = loading;
    this.#loading = loading;

    try {
      const scene = await this.#load({ signal, onLost: () => signal.aborted || this.#fail() });
      if (signal.aborted) {
        // The visitor has moved on. Nobody else knows this scene, so it has to be removed here.
        scene.dispose();
        return;
      }
      this.#scene = scene;
      this.#settle();
    } catch {
      if (!signal.aborted) this.#fail();
    }
  }

  #fail(): void {
    this.#release();
    this.#enter("failed");
  }

  #release(): void {
    this.#loading?.abort();
    this.#loading = undefined;
    this.#scene?.dispose();
    this.#scene = undefined;
  }

  #enter(phase: Phase): void {
    if (phase === this.#phase) return;
    this.#phase = phase;
    this.#onPhase(phase);
  }
}
