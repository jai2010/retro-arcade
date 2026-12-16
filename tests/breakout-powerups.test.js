// Structural tests for Task 10: breakout drops power-up capsules on brick
// destruction (12% chance), with wide / multi / slow effects, HUD chips
// showing remaining seconds, and game over only when ALL balls are lost.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../breakout/index.html", import.meta.url), "utf8");

test("breakout drops capsules with a 12% chance on brick destruction", () => {
  assert.match(src, /CAPSULE_CHANCE = 0\.12/);
  assert.match(src, /capsules\.push\(/);
  // Three capsule types colored coral / teal / gold.
  assert.match(src, /type: "wide", color: CORAL/);
  assert.match(src, /type: "multi", color: TEAL/);
  assert.match(src, /type: "slow", color: GOLD/);
});

test("wide power-up grows the paddle 70 to 105 for 10 seconds", () => {
  assert.match(src, /PADDLE_WIDE = 105/);
  assert.match(src, /WIDE_TIME = 10/);
  assert.match(src, /paddleW = effects\.wide > 0 \? PADDLE_WIDE : PADDLE_W/);
});

test("slow power-up scales ball speed by 0.75 for 8 seconds and reverts", () => {
  assert.match(src, /SLOW_FACTOR = 0\.75/);
  assert.match(src, /SLOW_TIME = 8/);
  // Expiry scales velocity back up.
  assert.match(src, /b\.vx \/= SLOW_FACTOR/);
});

test("multi power-up spawns two extra balls at plus-minus 30 degrees", () => {
  assert.match(src, /Math\.PI \/ 6/);
  // Catch fires the power tone and a popup label.
  assert.match(src, /Arcade\.audio\.beep\("power"\)/);
  assert.match(src, /popups\.push\(/);
});

test("HUD shows effect chips with remaining seconds", () => {
  assert.match(src, /id="chipWide"/);
  assert.match(src, /id="chipSlow"/);
  assert.match(src, /Math\.ceil\(effects\.wide\)/);
  assert.match(src, /Math\.ceil\(effects\.slow\)/);
});

test("game over happens only when all balls are lost", () => {
  assert.match(src, /balls\.length === 0/);
  // Balls live in an array, not a single object.
  assert.match(src, /let balls;/);
});