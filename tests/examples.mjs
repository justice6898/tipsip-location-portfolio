import assert from "node:assert/strict";
import test from "node:test";
import { LocationHistoryDeliveryDeadline } from "../source/src/features/locationHistory/locationHistoryDeliveryDeadline.ts";
import { PlaceSearchRequestAuthority } from "../source/src/services/location/placeSearchRequestAuthority.ts";
import { hasContinuityBreak } from "../excerpts/continuity.ts";
import { parseMatrix, rankSyntheticMatrix } from "../conventional/core/rank-routes.mjs";

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test("a completed delivery returns its value", async () => {
  const delivery = new LocationHistoryDeliveryDeadline(60000);
  try {
    const source = deferred();
    const result = delivery.wait(source.promise);
    source.resolve(7);
    assert.equal(await result, 7);
  } finally { delivery.dispose(); }
});

test("parent cancellation releases the waiter and a late completion cannot commit", async () => {
  const parent = new AbortController();
  const delivery = new LocationHistoryDeliveryDeadline(60000, parent.signal);
  try {
    const source = deferred();
    let commits = 0;
    const stopped = assert.rejects(delivery.wait(source.promise).then(() => { commits++; }), { name: "AbortError" });
    parent.abort();
    await stopped;
    source.resolve(7);
    await source.promise;
    assert.equal(commits, 0);
    assert.equal(delivery.signal.aborted, true);
  } finally { delivery.dispose(); }
});

test("an already-aborted parent rejects the wait and a late transport error stays observed", async () => {
  const parent = new AbortController();
  parent.abort();
  const delivery = new LocationHistoryDeliveryDeadline(60000, parent.signal);
  try {
    const transport = deferred();
    await assert.rejects(delivery.wait(transport.promise), { name: "AbortError" });
    transport.reject(new Error("synthetic late failure"));
    await new Promise(resolve => setImmediate(resolve));
  } finally { delivery.dispose(); }
});

test("a continuity boundary includes the lower edge and excludes the upper edge", () => {
  assert.equal(hasContinuityBreak([], 2, 5), false);
  assert.equal(hasContinuityBreak([2], 2, 5), true);
  assert.equal(hasContinuityBreak([5], 2, 5), false);
  assert.equal(hasContinuityBreak([1, 2, 2, 7], 2, 2), false);
  assert.equal(hasContinuityBreak([1, 2, 2, 7], 3, 8), true);
});

test("binary lookup agrees with an independent scan across generated sorted lists", () => {
  for (let size = 0; size <= 16; size++) {
    const boundaries = Array.from({ length: size }, (_, i) => 2 * Math.floor(i / 2) - 4);
    for (let start = -6; start <= 16; start++) {
      for (let end = start; end <= 18; end++) {
        const expected = boundaries.some(value => start <= value && value < end);
        assert.equal(hasContinuityBreak(boundaries, start, end), expected);
      }
    }
  }
});

test("a newer query or explicit invalidation makes a prior token stale", () => {
  const editor = new PlaceSearchRequestAuthority("first", "en");
  const old = editor.begin("cafe");
  const current = editor.begin("cafe");
  assert.equal(editor.isCurrent(old), false);
  assert.equal(editor.isCurrent(current), true);
  editor.invalidate();
  assert.equal(editor.isCurrent(current), false);
});

test("account switches, locale changes and editor closure reject old callbacks", () => {
  const editor = new PlaceSearchRequestAuthority("first", "en");
  let token = editor.begin("cafe");
  editor.setScope("first", "en");
  assert.equal(editor.isCurrent(token), true);
  editor.setScope("second", "en");
  editor.setScope("first", "en");
  assert.equal(editor.isCurrent(token), false);
  token = editor.begin("cafe");
  editor.setScope("first", "ko");
  assert.equal(editor.isCurrent(token), false);
  token = editor.begin("cafe");
  editor.close();
  assert.equal(editor.isCurrent(token), false);
});

test("changing route durations reverses the first place", () => {
  const a = rankSyntheticMatrix("[[170,40],[160,50]]");
  const b = rankSyntheticMatrix("[[40,170],[50,160]]");
  assert.equal(a[0].place, "Invented Fern Cafe");
  assert.deepEqual(a[0].legs, [40, 50]);
  assert.equal(b[0].place, "Invented Hazel Cafe");
});

test("reachable places precede partial ones, and all-null input still yields ranked rows", () => {
  const partial = rankSyntheticMatrix("[[10,40],[null,52]]");
  assert.equal(partial[0].place, "Invented Fern Cafe");
  assert.deepEqual(partial[1].legs, [10, null]);
  const absent = rankSyntheticMatrix("[[null,null],[null,null]]");
  assert.deepEqual(absent.map(row => [row.rank, row.longestSeconds, row.legs]),
    [[1, null, [null, null]], [2, null, [null, null]]]);
});

test("a tied synthetic score uses the stable candidate ID", () => {
  const ranked = rankSyntheticMatrix("[[12,12],[12,12]]");
  assert.deepEqual(ranked.map(row => row.place), ["Invented Hazel Cafe", "Invented Fern Cafe"]);
});

test("matrix bounds include zero and 14400; invalid cells and shapes fail", () => {
  assert.deepEqual(parseMatrix("[[0,14400],[null,4]]"), [[0,14400],[null,4]]);
  for (const bad of ["", "[]", "[[1,2],[false,3]]", "[[-1,2],[3,4]]", "[[14401,2],[3,4]]", "[[1.5,2],[3,4]]"]) {
    assert.throws(() => parseMatrix(bad), RangeError);
  }
});
