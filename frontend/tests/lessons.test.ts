import { test } from "node:test";
import assert from "node:assert/strict";
import { LESSONS, lessonState } from "../lib/lessons.ts";

test("lessons open one after another", () => {
  assert.equal(lessonState(0, []), "open");
  assert.equal(lessonState(1, []), "locked");
  assert.equal(lessonState(1, [LESSONS[0].id]), "open");
  assert.equal(lessonState(0, [LESSONS[0].id]), "done");
});

test("every quiz answer points at one of its options and ids can be saved", () => {
  for (const lesson of LESSONS) {
    assert.match(lesson.id, /^[a-z0-9-]{1,40}$/);
    for (const q of lesson.quiz) assert.ok(q.answer >= 0 && q.answer < q.options.length);
  }
});
