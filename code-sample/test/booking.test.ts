import assert from "node:assert/strict";
import { test } from "node:test";
import { BookingDesk, type Deliver, type Reply } from "../src/booking/desk.ts";
import { Submission } from "../src/booking/submission.ts";
import { randomNumbers } from "./random.ts";

const now = () => "2027-01-15T18:05";
const request = { name: "Maria Example", phone: "2100000000", guests: 4, time: "2027-01-15T20:30" };

/** A restaurant that writes down what it receives */
function restaurant(deliver: Deliver = async () => {}) {
  const received: string[] = [];
  const desk = new BookingDesk({
    now,
    deliver: async (booking, reference) => {
      await deliver(booking, reference);
      received.push(reference);
    },
  });
  return { desk, received };
}

test("two clicks send one request", async () => {
  const { desk, received } = restaurant();
  let sent = 0;
  const submission = new Submission((content: typeof request, key) => {
    sent++;
    return desk.receive(key, content);
  });

  const [first, second] = await Promise.all([submission.submit(request), submission.submit(request)]);

  assert.equal(sent, 1);
  assert.equal(received.length, 1);
  assert.equal(first, second);
});

test("a changed request is a new one", async () => {
  const keys: string[] = [];
  const submission = new Submission(async (_: typeof request, key) => keys.push(key));

  await submission.submit(request);
  await submission.submit({ ...request, guests: 5 });

  assert.equal(new Set(keys).size, 2);
});

test("a request that arrives twice at the same time is delivered once", async () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const { desk, received } = restaurant(() => promise);

  const replies = [desk.receive("key", request), desk.receive("key", request)];
  resolve();
  const [first, second] = await Promise.all(replies);

  assert.equal(first?.status, 201);
  assert.deepEqual(first, second);
  assert.equal(received.length, 1);
});

test("a failed delivery can be repeated with the same key and keeps its reference", async () => {
  const references: string[] = [];
  const { desk, received } = restaurant(async (_, reference) => {
    references.push(reference);
    if (references.length === 1) throw new Error("The mail server does not answer.");
  });

  assert.equal((await desk.receive("key", request)).status, 503);
  assert.equal((await desk.receive("key", request)).status, 201);
  assert.equal(received.length, 1);
  assert.equal(references[0], references[1]);
});

test("a key cannot be used for another request", async () => {
  const { desk, received } = restaurant();

  await desk.receive("key", request);

  assert.equal((await desk.receive("key", { ...request, guests: 2 })).status, 409);
  assert.equal(received.length, 1);
});

test("a wrong request is refused and does not use up its key", async () => {
  const { desk } = restaurant();

  assert.equal((await desk.receive("key", { ...request, guests: 0 })).status, 400);
  assert.equal((await desk.receive("key", request)).status, 201);
});

test("old keys are forgotten", async () => {
  let time = 0;
  let deliveries = 0;
  const desk = new BookingDesk({
    now,
    remember: 1000,
    clock: () => time,
    deliver: async () => {
      deliveries++;
    },
  });

  await desk.receive("key", request);
  time = 999;
  await desk.receive("key", request);
  assert.equal(deliveries, 1);
  time = 1000;
  await desk.receive("key", request);
  assert.equal(deliveries, 2);
});

test("on a connection that loses every third message, each of 500 bookings arrives exactly once", async () => {
  const random = randomNumbers(2027);
  const { desk, received } = restaurant();
  const lose = () => {
    if (random(3) === 0) throw new Error("The connection was lost.");
  };

  const references: string[] = [];
  let clicks = 0;
  for (let guest = 0; guest < 500; guest++) {
    const submission = new Submission(async (content: typeof request, key): Promise<Reply> => {
      lose(); // the request, before it arrives
      const reply = await desk.receive(key, content);
      lose(); // the answer, after the booking has been delivered
      return reply;
    });

    let reply: Reply | undefined;
    for (let attempt = 0; attempt < 50 && reply === undefined; attempt++) {
      clicks++;
      reply = await submission.submit({ ...request, name: `Guest ${guest}` }).catch(() => undefined);
    }
    assert.equal(reply?.status, 201);
    references.push(reply.reference);
  }

  assert.ok(clicks > 1000);
  assert.equal(received.length, 500);
  assert.deepEqual(references, received);
});
