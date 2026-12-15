import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../2048/index.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Structural test: the slide/merge animation machinery must exist.
// Behavioral verification (tiles visibly slide and pop) is covered by manual play.
test("2048 move() drives a slide/merge animation", () => {
  assert.match(script, /slideDur/, "slide duration constant");
  assert.match(script, /popDur/, "pop duration constant");
  assert.match(script, /prefers-reduced-motion/, "reduced-motion guard");
  assert.match(script, /pendingMove/, "one queued move during animation");
  assert.match(script, /requestAnimationFrame/, "animation render loop");
  assert.match(script, /sources/, "move() records per-tile source cells");
});