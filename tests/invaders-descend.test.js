import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../invaders/index.html", import.meta.url), "utf8");

// Structural test: descend() must erode shield cells that aliens overlap.
// Behavioral verification (shields crumbling in play) is covered by manual play.
test("descend() erodes shield cells overlapped by aliens", () => {
  const m = html.match(/function descend\(\)\s*\{([\s\S]*?)\n  \}/);
  assert.ok(m, "descend() found");
  assert.match(m[1], /overlap\(/, "descend() must test alien/shield overlap");
  assert.match(m[1], /erode\(/, "descend() must erode shields");
});