// Structural tests for the Task 6 migration: every game loads the shared
// assets/arcade.js, drops its inline theme-toggle script, delegates its
// best-score storage to Arcade.store, and delegates roundRect pathing.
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

// Games whose best-score storage is the named loadBest/saveBest pair.
// fifteen, rallyrun, lunarlander, minesweeper keep their game-specific
// record storage (no named loadBest/saveBest functions) — see ledger ruling.
const STORE_GAMES = [
  "2048", "asteroids", "breakout", "connect4", "frogger", "highwayhero",
  "hillclimb", "invaders", "memory", "missilecommand", "pacman",
  "pocketpool", "pong", "roadrider", "ropedrop", "simon", "skyhop",
  "slingshot", "snake", "sokoban", "tetris", "whackamole"
];

// roundRect shapes: ctx-first (direct swap), closure-ctx (wrapper),
// Path2D-based roundRectPath (kept local).
const DIRECT_RR = ["breakout", "tetris"];
const WRAP_RR = [
  "2048", "connect4", "fifteen", "frogger", "highwayhero", "hillclimb",
  "lunarlander", "memory", "minesweeper", "pacman", "pocketpool",
  "rallyrun", "roadrider", "ropedrop", "skyhop", "slingshot", "snake",
  "sokoban", "whackamole"
];
const PATH_RR = ["asteroids", "invaders", "pong", "simon"];

const read = g => readFileSync(new URL(`../${g}/index.html`, import.meta.url), "utf8");

test("every game loads assets/arcade.js immediately before metrics.js", () => {
  for (const g of GAMES) {
    const s = read(g);
    assert.ok(
      s.includes('<script src="../assets/arcade.js"></script>\n<script src="../metrics.js" defer></script>'),
      `${g}: arcade.js tag missing or not immediately before metrics.js`
    );
  }
});

test("no game keeps an inline theme-toggle script", () => {
  for (const g of GAMES) {
    const s = read(g);
    assert.ok(!s.includes("arcade.theme.v1"), `${g}: inline theme script still present`);
    assert.ok(
      s.includes('Arcade.theme.init(document.getElementById("lights"));'),
      `${g}: Arcade.theme.init call missing`
    );
  }
});

test("named loadBest/saveBest delegate to Arcade.store", () => {
  for (const g of STORE_GAMES) {
    const s = read(g);
    const lb = s.match(/function loadBest\([^)]*\) \{[\s\S]*?\n  \}/);
    const sb = s.match(/function saveBest\([^)]*\) \{[\s\S]*?\n  \}/);
    assert.ok(lb, `${g}: loadBest not found`);
    assert.ok(lb[0].includes("Arcade.store.load"), `${g}: loadBest does not use Arcade.store.load`);
    assert.ok(!lb[0].includes("localStorage"), `${g}: loadBest still touches localStorage directly`);
    assert.ok(sb, `${g}: saveBest not found`);
    assert.ok(sb[0].includes("Arcade.store.save"), `${g}: saveBest does not use Arcade.store.save`);
    assert.ok(!sb[0].includes("localStorage"), `${g}: saveBest still touches localStorage directly`);
  }
});

test("roundRect delegates to Arcade.roundRect", () => {
  for (const g of DIRECT_RR) {
    assert.ok(read(g).includes("const roundRect = Arcade.roundRect;"), `${g}: direct roundRect swap missing`);
  }
  for (const g of WRAP_RR) {
    assert.ok(read(g).includes("Arcade.roundRect(ctx"), `${g}: roundRect wrapper missing`);
  }
  for (const g of PATH_RR) {
    assert.ok(read(g).includes("function roundRectPath"), `${g}: roundRectPath should be kept`);
  }
});