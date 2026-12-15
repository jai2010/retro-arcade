// Structural tests for Task 9: snake has an optional wrap-around mode
// (persisted under snake.wrap.v1, default off) and a speed chip in the HUD.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../snake/index.html", import.meta.url), "utf8");

test("snake has a wrap-edges toggle persisted under snake.wrap.v1", () => {
  assert.match(src, /id="wrapToggle"/);
  assert.match(src, /snake\.wrap\.v1/);
  // Default off = classic walls.
  assert.match(src, /Arcade\.store\.load\(WRAP_KEY, false\)/);
});

test("snake head wraps modulo GRID when wrap mode is on", () => {
  assert.match(src, /\(head\.x \+ GRID\) % GRID/);
  assert.match(src, /\(head\.y \+ GRID\) % GRID/);
});

test("snake HUD shows a speed chip in cells per second", () => {
  assert.match(src, /id="speed"/);
  // Cells/sec derived from the step interval.
  assert.match(src, /1000 \/ interval/);
});