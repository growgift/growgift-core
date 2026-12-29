import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSignup } from "../lib/signup.ts";

const base = { firstName: "A", familyName: "B", email: "a@b.co", phone: "0400 000 000", dateOfBirth: "1980-01-01", password: "correct horse battery" };

test("the repeated password has to match", () => {
  assert.ok(validateSignup({ ...base, confirmPassword: "correct horse batter" }).confirmPassword);
  assert.ok(validateSignup({ ...base, confirmPassword: "" }).confirmPassword);
  assert.deepEqual(validateSignup({ ...base, confirmPassword: base.password }), {});
});
