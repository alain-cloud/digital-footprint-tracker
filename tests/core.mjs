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
import { estimate } from "../src/mail.ts";
test("unknowns do not imply safety", () => {
  assert.deepEqual(estimate([]), [0, 100]);
  assert.deepEqual(estimate(["yes", "no", "?", "no", "no"]), [30, 50]);
  assert.deepEqual(estimate(Array(5).fill("yes")), [100, 100]);
});
import { inventory, scanFile } from "../src/inbox.ts";
test("archive streaming skips bodies and unrelated recipients", async () => {
  const data = inventory("demo@example.org", []);
  const header =
    "From: no-reply@demo.example\nTo: demo@example.org\nSubject: Account created\n\n";
  await scanFile(
    new Blob([
      "From sender\n" +
        header +
        "x".repeat(210000) +
        "\nFrom sender\n" +
        header,
    ]),
    true,
    data.add,
  );
  assert.equal(data.records.get("demo.example").count, 2);
});
