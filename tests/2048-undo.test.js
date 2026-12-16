// Structural tests for Task 12: 2048 gets a 10-step undo. A stack of
// {grid, score} snapshots is pushed before each successful move (capped at
// 10); an Undo button in .actions and the u key pop it, restore grid+score,
// beep('move'), and the button is aria-disabled when the stack is empty.
// Undo never restores the best score; a new game clears the stack.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../2048/index.html", import.meta.url), "utf8");

test("undo stack exists and is capped at 10 snapshots", () => {
  assert.match(src, /undoStack/);
  assert.match(src, /UNDO_MAX = 10/);
  // Cap enforced: oldest entry dropped when exceeding max.
  assert.match(src, /undoStack\.length > UNDO_MAX[\s\S]{0,80}shift\(\)/);
});

test("snapshot captures a deep copy of grid and score before mutation", () => {
  // Deep copy of the 2D board (row.slice per row), plus score.
  assert.match(src, /board\.map\(\(row\) => row\.slice\(\)\)/);
  assert.match(src, /score/);
});

test("snapshot is pushed only after the move is confirmed successful", () => {
  // move() must push after the `if (!changed) return;` guard.
  const push = src.indexOf("pushUndo(");
  const changed = src.indexOf("if (!changed) return;");
  assert.ok(push > 0 && changed > 0, "pushUndo call and changed guard both exist");
  assert.ok(push > changed, "pushUndo happens after the !changed early return");
});

test("Undo button lives in .actions and starts aria-disabled", () => {
  const actions = src.match(/<div class="actions">[\s\S]*?<\/div>/);
  assert.ok(actions, ".actions block exists");
  assert.match(actions[0], /id="undoBtn"/);
  assert.match(actions[0], /aria-disabled="true"/);
  assert.match(actions[0], /type="button"/);
});

test("u key (and U) triggers undo", () => {
  assert.match(src, /e\.key === "u" \|\| e\.key === "U"/);
});

test("undo restores grid and score, beeps move, updates the button", () => {
  assert.match(src, /function undo\(\)/);
  // Game code is 2-space indented inside an IIFE; bodies close with "  }".
  const undoBody = src.match(/function undo\(\) \{[\s\S]*?\n {2}\}/);
  assert.ok(undoBody, "undo() function exists");
  assert.match(undoBody[0], /undoStack\.pop\(\)/);
  assert.match(undoBody[0], /board = /);
  assert.match(undoBody[0], /score = /);
  assert.match(undoBody[0], /Arcade\.audio\.beep\("move"\)/);
  // Button reflects emptiness after popping.
  assert.match(undoBody[0], /updateUndoBtn\(\)/);
});

test("undo does not restore the best score", () => {
  const undoBody = src.match(/function undo\(\) \{[\s\S]*?\n {2}\}/)[0];
  // No best mutation and no saveBest inside undo — best only moves up via
  // updateStats(), which never lowers it.
  assert.doesNotMatch(undoBody, /saveBest/);
  assert.doesNotMatch(undoBody, /best\s*=/);
});

test("new game clears the undo stack", () => {
  const resetBody = src.match(/function reset\(\) \{[\s\S]*?\n {2}\}/);
  assert.ok(resetBody, "reset() function exists");
  assert.match(resetBody[0], /undoStack = \[\]/);
});

test("undo button is wired to the undo handler", () => {
  assert.match(src, /getElementById\("undoBtn"\)\.addEventListener\("click", undo\)/);
});