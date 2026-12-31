import { test } from "node:test";
import assert from "node:assert/strict";
import { draftPhone, phoneProblem, splitPhone, toE164 } from "../lib/phone.ts";

test("saved and typed numbers split into country code and number", () => {
  assert.deepEqual(splitPhone("+61412345678"), { code: "+61", number: "412345678" });
  assert.deepEqual(splitPhone("+85291234567"), { code: "+852", number: "91234567" });
  assert.deepEqual(splitPhone("0412 345 678"), { code: "+61", number: "0412 345 678" });
  assert.deepEqual(splitPhone("+9995551234"), { code: "", number: "+9995551234" });
});

test("typing is kept as entered", () => {
  for (const number of ["", "0", "0412 ", "0412 345 678"])
    assert.deepEqual(splitPhone(draftPhone({ code: "+44", number })), { code: "+44", number });
});

test("saved in E.164, without the leading 0", () => {
  assert.equal(toE164({ code: "+61", number: "0412 345 678" }), "+61412345678");
  assert.equal(toE164({ code: "+1", number: "(415) 555-0123" }), "+14155550123");
});

test("each mistake gets its own message", () => {
  assert.equal(phoneProblem({ code: "+61", number: "0412 345 678" }), null);
  assert.equal(phoneProblem({ code: "+64", number: "021 123 4567" }), null);
  assert.match(phoneProblem({ code: "", number: "412345678" })!, /Choose the country code/);
  assert.match(phoneProblem({ code: "+61", number: " " })!, /Enter your mobile number/);
  assert.match(phoneProblem({ code: "+61", number: "+61412345678" })!, /digits only/);
  assert.match(phoneProblem({ code: "+61", number: "0212 345 678" })!, /starting with 4/);
  assert.match(phoneProblem({ code: "+64", number: "123" })!, /right length/);
});
