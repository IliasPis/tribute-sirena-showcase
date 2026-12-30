import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBooking, timeAt } from "../src/booking/form.ts";

const NOW = "2027-01-15T18:05";
const input = { name: "  Maria   Example ", phone: "+30 210 000-0000", guests: 4, time: "2027-01-15T20:30" };

const problems = (change: Record<string, unknown>) => {
  const checked = checkBooking({ ...input, ...change }, NOW);
  return checked.ok ? [] : Object.keys(checked.problems);
};

test("a correct request is accepted and tidied up", () => {
  assert.deepEqual(checkBooking(input, NOW), {
    ok: true,
    booking: { name: "Maria Example", phone: "+302100000000", guests: 4, time: "2027-01-15T20:30" },
  });
});

test("each problem belongs to its field", () => {
  assert.deepEqual(problems({ name: " " }), ["name"]);
  assert.deepEqual(problems({ phone: "12345" }), ["phone"]);
  assert.deepEqual(problems({ guests: 0 }), ["guests"]);
  assert.deepEqual(problems({ guests: 2.5 }), ["guests"]);
  assert.deepEqual(problems({ guests: "4" }), ["guests"]);
  assert.deepEqual(problems({ name: "", guests: 13 }), ["name", "guests"]);
});

test("the time has to exist, lie ahead and be within the opening hours", () => {
  assert.deepEqual(problems({ time: "2027-02-30T20:00" }), ["time"]);
  assert.deepEqual(problems({ time: "2027-01-15T18:05" }), ["time"]);
  assert.deepEqual(problems({ time: "2027-01-16T11:59" }), ["time"]);
  assert.deepEqual(problems({ time: "2027-01-16T22:31" }), ["time"]);
  assert.deepEqual(problems({ time: "2027-01-16T22:30" }), []);
});

test("a request that does not come from the form is refused, not crashed on", () => {
  for (const nonsense of [null, undefined, 7, "booking", [], {}]) {
    const checked = checkBooking(nonsense, NOW);
    assert.deepEqual(checked.ok || Object.keys(checked.problems), ["name", "phone", "guests", "time"]);
  }
});

test("the time at the restaurant does not depend on the place of the server", () => {
  assert.equal(timeAt("Europe/Athens", new Date("2027-01-15T22:30:00Z")), "2027-01-16T00:30");
  assert.equal(timeAt("Europe/Athens", new Date("2027-07-15T17:05:00Z")), "2027-07-15T20:05");
});
