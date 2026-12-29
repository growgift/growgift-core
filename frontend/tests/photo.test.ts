import { test } from "node:test";
import assert from "node:assert/strict";
import { fitWithin } from "../lib/photo.ts";

test("a large photo is shrunk keeping its shape, and a small one is left alone", () => {
  assert.deepEqual(fitWithin(4000, 3000), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3000, 4000), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 });
});
