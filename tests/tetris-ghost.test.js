// Structural tests for Task 8: tetris draws a ghost piece at the active
// piece's landing position — 25% alpha fill, dashed outline, and only when
// the landing row differs from the current row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../tetris/index.html", import.meta.url), "utf8");

test("tetris simulates gravity to find the landing row", () => {
  assert.match(src, /function ghostY\(\)/);
  // Gravity simulation reuses the existing collision check.
  assert.match(src, /while \(!collides\(current\.type, current\.rot, current\.x, y \+ 1\)\) y\+\+;/);
});

test("tetris draws the ghost with 25% alpha and a dashed outline", () => {
  assert.match(src, /globalAlpha = 0\.25/);
  assert.match(src, /setLineDash\(\[/);
});

test("tetris hides the ghost when the piece is at rest", () => {
  // Ghost only drawn when the landing row differs from the current row.
  assert.match(src, /gy !== current\.y/);
});