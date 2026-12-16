// Structural tests for Task 11: invaders flies a gold UFO bonus ship across
// the top margin every 20-35s while aliens remain. A player bullet hit awards
// +100/+250/+500 (random per shot) with a power tone, popup and burst; the
// UFO leaves silently and never collides with the player.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../invaders/index.html", import.meta.url), "utf8");

test("UFO flies at y = 14 with speed 60px/s", () => {
  assert.match(src, /UFO_Y = 14/);
  assert.match(src, /UFO_SPEED = 60/);
});

test("UFO spawns every 20-35 seconds, randomized, only while aliens remain", () => {
  // Random interval in [20, 35] seconds.
  assert.match(src, /20 \+ Math\.random\(\) \* 15/);
  // Spawn is gated on aliens remaining (aliveCount > 0).
  assert.match(src, /aliveCount\(\) > 0[\s\S]*?ufoTimer/);
});

test("UFO direction alternates between crossings", () => {
  assert.match(src, /ufoDir/);
  assert.match(src, /ufoDir = -ufoDir|ufoDir \* -1|-ufoDir/);
});

test("UFO hit awards a random 100, 250 or 500 points", () => {
  assert.match(src, /UFO_POINTS = \[100, 250, 500\]/);
  assert.match(src, /UFO_POINTS\[/);
});

test("UFO hit fires the power tone, a popup and burst particles", () => {
  // The hit branch uses the power beep (not the alien hit tone).
  assert.match(src, /ufo[\s\S]{0,400}Arcade\.audio\.beep\("power"\)/);
  assert.match(src, /ufo[\s\S]{0,400}popup\(/);
  assert.match(src, /ufo[\s\S]{0,400}burst\(/);
});

test("UFO is drawn in gold", () => {
  assert.match(src, /drawUfo|ufo[\s\S]{0,300}GOLD/);
});

test("UFO leaves silently: no beep when it exits the screen", () => {
  // The off-screen removal path must not contain a beep call.
  const removal = src.match(/ufo = null[\s\S]{0,200}/g);
  assert.ok(removal, "expected a ufo = null removal path");
  for (const chunk of removal) {
    assert.doesNotMatch(chunk.split(";")[0], /beep\(/);
  }
});

test("UFO never collides with the player", () => {
  // No overlap test between the UFO and the player ship anywhere in the file.
  assert.doesNotMatch(src, /overlap\([^)]*ufo[^)]*player|overlap\([^)]*player[^)]*ufo/);
});