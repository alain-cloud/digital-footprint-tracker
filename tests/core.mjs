import test from "node:test";
import assert from "node:assert/strict";
import { parse, compare } from "../src/core.ts";
test("formats", () => {
  assert.equal(parse("Éloïse Martin", 0).type, "name");
  assert.equal(parse("@example", 1).type, "handle");
  assert.equal(parse("https://github.com/example", 2).type, "profile");
});
test("privacy", () => {
  for (const s of [
    "a@example.org",
    "123456",
    "https://github.com.evil/a",
    "user:foo",
  ])
    assert.equal(parse(s, 0), null);
});
test("references", () =>
  assert.deepEqual(compare("Java Python", ["JavaScript", "python"]), [
    { w: "java", refs: [] },
    { w: "python", refs: [2] },
  ]));
