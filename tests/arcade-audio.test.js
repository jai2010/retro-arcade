// Structural tests for Task 7: every game has a mute button wired to
// Arcade.audio, and each game fires the beeps its event table row names.
// Beep sets come from the plan's Task 7 table; asteroids is absent from
// the table and follows the breakout/invaders pattern (ledger ruling).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const GAMES = [
  "2048", "asteroids", "breakout", "connect4", "fifteen", "frogger",
  "highwayhero", "hillclimb", "invaders", "lunarlander", "memory",
  "minesweeper", "missilecommand", "pacman", "pocketpool", "pong",
  "rallyrun", "roadrider", "ropedrop", "simon", "skyhop", "slingshot",
  "snake", "sokoban", "tetris", "whackamole"
];

// game -> beep names the plan's table (or ruling) requires
const BEEPS = {
  "2048": ["score", "win"],
  "asteroids": ["hit", "lose", "clear"],
  "breakout": ["hit", "move", "clear"],
  "connect4": ["move", "win", "lose"],
  "fifteen": ["move", "win"],
  "frogger": ["score", "lose"],
  "highwayhero": ["lose", "score"],
  "hillclimb": ["lose", "score"],
  "invaders": ["hit", "lose", "clear"],
  "lunarlander": ["score", "lose", "win"],
  "memory": ["score", "win"],
  "minesweeper": ["move", "lose", "win"],
  "missilecommand": ["score", "lose"],
  "pacman": ["move", "power", "lose"],
  "pocketpool": ["score", "win"],
  "pong": ["move", "score"],
  "rallyrun": ["score", "win"],
  "roadrider": ["lose", "score"],
  "ropedrop": ["score", "win", "lose"],
  "simon": ["score", "lose"],
  "skyhop": ["lose", "score"],
  "slingshot": ["score", "lose", "win"],
  "snake": ["score", "lose"],
  "sokoban": ["move", "win"],
  "tetris": ["clear", "hit", "power"],
  "whackamole": ["score"]
};

const TONES = ["move", "score", "clear", "hit", "lose", "power", "win"];

const read = g => readFileSync(new URL(`../${g}/index.html`, import.meta.url), "utf8");

test("every game has a mute button wired to Arcade.audio.initMute", () => {
  const arcade = readFileSync(new URL("../assets/arcade.js", import.meta.url), "utf8");
  assert.ok(arcade.includes("initMute"), "arcade.js: audio.initMute helper missing");
  for (const g of GAMES) {
    const s = read(g);
    assert.ok(s.includes('<button id="muteBtn"'), `${g}: mute button missing`);
    assert.ok(/<button id="muteBtn"[^>]*aria-pressed=/.test(s), `${g}: mute button lacks aria-pressed`);
    assert.ok(
      s.includes('Arcade.audio.initMute(document.getElementById("muteBtn"))'),
      `${g}: initMute wiring missing`
    );
  }
});

test("every game fires its table beeps at event sites", () => {
  for (const g of GAMES) {
    const s = read(g);
    for (const name of BEEPS[g]) {
      assert.ok(
        s.includes(`Arcade.audio.beep("${name}")`),
        `${g}: beep("${name}") missing`
      );
    }
  }
});

test("no game beeps with a tone outside the shared TONES set", () => {
  for (const g of GAMES) {
    const s = read(g);
    for (const m of s.matchAll(/Arcade\.audio\.beep\("([^"]+)"\)/g)) {
      assert.ok(TONES.includes(m[1]), `${g}: unknown tone "${m[1]}"`);
    }
  }
});