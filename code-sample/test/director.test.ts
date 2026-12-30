import assert from "node:assert/strict";
import { test } from "node:test";
import { type LoadOptions, type Phase, type Scene, SceneDirector } from "../src/scenes/director.ts";
import { randomNumbers } from "./random.ts";

class FakeScene implements Scene {
  playing = false;
  disposed = false;

  play(): void {
    assert.ok(!this.disposed && !this.playing, "played twice, or after its removal");
    this.playing = true;
  }

  pause(): void {
    assert.ok(!this.disposed && this.playing, "paused without playing");
    this.playing = false;
  }

  dispose(): void {
    assert.ok(!this.disposed, "removed twice");
    this.disposed = true;
    this.playing = false;
  }
}

/** Collects the requests for a scene. The test decides when each one succeeds or fails. */
function stage() {
  const requests: (LoadOptions & PromiseWithResolvers<Scene>)[] = [];
  const phases: Phase[] = [];
  const director = new SceneDirector(
    (options) => {
      const request = { ...options, ...Promise.withResolvers<Scene>() };
      requests.push(request);
      return request.promise;
    },
    (phase) => phases.push(phase),
  );
  const request = (index: number) => requests[index] ?? assert.fail(`There is no request ${index}.`);
  return { director, requests, phases, request };
}

const settled = () => new Promise((resolve) => setImmediate(resolve));

test("a scene is loaded when it comes near and plays while it can be seen", async () => {
  const { director, phases, request } = stage();
  const scene = new FakeScene();

  director.update({ near: true });
  request(0).resolve(scene);
  await settled();
  director.update({ visible: true });
  director.update({ awake: false });
  director.update({ awake: true });
  director.update({ visible: false });
  director.update({ near: false });

  assert.deepEqual(phases, ["loading", "paused", "playing", "paused", "playing", "paused", "waiting"]);
  assert.ok(scene.disposed);
});

test("a scene that arrives after the visitor has left is removed at once", async () => {
  const { director, phases, request } = stage();
  const scene = new FakeScene();

  director.update({ near: true });
  director.update({ near: false });
  assert.ok(request(0).signal.aborted);
  request(0).resolve(scene);
  await settled();

  assert.ok(scene.disposed);
  assert.deepEqual(phases, ["loading", "waiting"]);
});

test("a visitor who comes back gets the second scene, even if the first arrives later", async () => {
  const { director, request } = stage();
  const [first, second] = [new FakeScene(), new FakeScene()];

  director.update({ near: true, visible: true });
  director.update({ near: false, visible: false });
  director.update({ near: true, visible: true });
  request(1).resolve(second);
  await settled();
  request(0).resolve(first);
  await settled();

  assert.ok(first.disposed);
  assert.ok(second.playing);
});

test("a scene that cannot be loaded leaves the picture and is not requested again", async () => {
  const { director, requests, request } = stage();

  director.update({ near: true });
  request(0).reject(new Error("offline"));
  await settled();
  director.update({ near: false });
  director.update({ near: true, visible: true });

  assert.equal(director.phase, "failed");
  assert.equal(requests.length, 1);
});

test("a failure after the visitor has left does not count", async () => {
  const { director, requests, request } = stage();

  director.update({ near: true });
  director.update({ near: false });
  request(0).reject(new Error("aborted"));
  await settled();
  director.update({ near: true });

  assert.equal(director.phase, "loading");
  assert.equal(requests.length, 2);
});

test("the picture returns when the browser takes the graphics card away", async () => {
  const { director, request } = stage();
  const scene = new FakeScene();

  director.update({ near: true, visible: true });
  request(0).resolve(scene);
  await settled();
  request(0).onLost();

  assert.equal(director.phase, "failed");
  assert.ok(scene.disposed);
});

test("a scene that has been removed can no longer report a failure", async () => {
  const { director, request } = stage();

  director.update({ near: true });
  request(0).resolve(new FakeScene());
  await settled();
  director.update({ near: false });
  request(0).onLost();

  assert.equal(director.phase, "waiting");
});

test("a scene that is already visible does not wait for the message that it is near", () => {
  const { director } = stage();

  director.update({ visible: true });

  assert.equal(director.phase, "loading");
});

test("no order of events leaves a scene behind", async () => {
  for (let seed = 1; seed <= 200; seed++) {
    const random = randomNumbers(seed);
    const { director, requests } = stage();
    const scenes: FakeScene[] = [];
    const situation = { near: false, visible: false, awake: true };
    let answered = 0;

    for (let step = 0; step < 40; step++) {
      const action = random(5);
      if (action === 0) {
        situation.near = !situation.near;
        situation.visible &&= situation.near;
      } else if (action === 1) situation.visible = situation.near && !situation.visible;
      else if (action === 2) situation.awake = !situation.awake;
      else if (answered < requests.length) {
        const scene = new FakeScene();
        scenes.push(scene);
        requests[answered++]?.resolve(scene);
      }
      director.update(situation);
      await settled();

      const alive = scenes.filter((scene) => !scene.disposed);
      assert.ok(alive.length <= 1, `seed ${seed}: two scenes at the same time`);
      for (const scene of alive) assert.equal(scene.playing, situation.visible && situation.awake);
      assert.equal(director.phase === "waiting", !situation.near);
    }

    director.close();
    for (const request of requests.slice(answered)) {
      const late = new FakeScene();
      scenes.push(late);
      request.resolve(late);
    }
    await settled();
    assert.ok(
      scenes.every((scene) => scene.disposed),
      `seed ${seed}: a scene was left behind`,
    );
  }
});
