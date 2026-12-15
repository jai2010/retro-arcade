# Retro Arcade Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix verified bugs, extract shared boilerplate into `assets/arcade.js`, add sound, auto-pause, resume, and per-game gameplay features across all 26 games, then audit accessibility, consistency, and performance.

**Architecture:** Each game stays a self-contained HTML file (offline-first constraint — no build step, no framework). Shared logic moves into one new file `assets/arcade.js` loaded synchronously in each game's `<head>` before the inline game script. Gameplay features are implemented inside each game's existing IIFE.

**Tech Stack:** Vanilla JS, HTML5 Canvas, Web Audio API (oscillator beeps only — no audio assets), localStorage, Node `--check` + headless Chrome for verification (no test framework exists in this repo; `validate.sh` is the harness).

**Spec:** This plan is its own spec. Verified findings that drive it:
- `validate.sh` points at `/Users/jai/Dev/playground/ytVideo/arcade` (wrong root; the repo was cloned to `retro-arcade/`).
- `invaders` `descend()` (invaders/index.html:938) never erodes shields — aliens pass through bunkers.
- `2048` merges snap instantly — no slide/pop animation.
- 24 of 26 games define `togglePause` but none listen for `visibilitychange`; games keep running in background tabs.
- 27 files duplicate the theme-toggle script; 25 duplicate `loadBest`/`saveBest`; 25 duplicate `roundRect`.
- Retracted (verified NOT bugs): snake self-collision exists (snake/index.html:624); breakout horizontal-loop is impossible (`MAX_BOUNCE_ANGLE = π/3` guarantees vertical velocity).

## Global Constraints

- Offline-first: no external URLs, no network calls, no build step. `validate.sh` enforces zero external URLs.
- Every game remains a single playable HTML file; `assets/arcade.js` is the only new shared file.
- All localStorage access wrapped in try/catch (private-window safety).
- Respect `prefers-reduced-motion`: animations collapse to near-zero duration (existing pattern: `transition-duration:.01ms!important`).
- Keyboard shortcuts must not regress; existing keys keep working.
- Best-score localStorage keys are NOT renamed (existing user data must survive).
- Commit after every task. Work on branch `improvements` cut from `main`.
- Verification for every task: `./validate.sh` passes for touched games (JS syntax OK, headless render OK, 0 external URLs) — after Task 1 fixes its root path.

## Review Focus

- A game loaded in a private window (localStorage throws) must still play — every `Arcade.store` call site keeps its try/catch behavior.
- A backgrounded tab must not accumulate score/deaths — auto-pause must engage on `visibilitychange` for every game with a pause function, and must not fire during the game-over overlay.
- Audio must never autoplay before a user gesture (browser policy + existing silent-start behavior) — `Arcade.audio` initializes its AudioContext lazily on first input.
- Muted preference must persist and be honored across all games — single key `arcade.mute.v1`.
- Resume prompts must not appear when no saved game exists, and must not corrupt a fresh game if the user chooses "New game".

---

## Phase 1 — Correctness & tooling

### Task 1: Fix validate.sh

**Files:**
- Modify: `validate.sh`

**Interfaces:**
- Produces: working `./validate.sh` that every later task runs for verification.

- [ ] **Step 1:** Replace the hardcoded `ROOT="/Users/jai/Dev/playground/ytVideo/arcade"` with `ROOT="$(cd "$(dirname "$0")" && pwd)"` and build `GAMES` by globbing `"$ROOT"/*/index.html` (sorted) instead of the literal list. Keep the per-file checks (JS syntax via `node --check`, external-URL scan, headless Chrome render) unchanged.
- [ ] **Step 2:** Run `./validate.sh`. Expected: all 26 games print `JS syntax: OK`, `headless render: OK`, `external URLs: 0`.
- [ ] **Step 3:** Commit: `fix validate.sh to use repo root and glob games`

### Task 2: Invaders — erode shields when aliens descend into them

**Files:**
- Modify: `invaders/index.html`

**Interfaces:**
- Consumes: existing `erode(shield, cx, cy, radius)` and `overlap(x,y,w,h,X,Y,W,H)` helpers, `alienX(a)`/`alienY(a)`, `shields`, `formation`.
- Produces: nothing external.

- [ ] **Step 1:** In `descend()`, after `formation.y += ...`, loop over all shields' alive cells and any alive alien whose rect (`alienX(a), alienY(a), ALIEN_W, ALIEN_H`) overlaps the cell rect; call `erode(shield, cell.x + cell.w/2, cell.y + cell.h/2, 9)` for each overlapping cell (slightly wider radius than bullet erosion so bunkers visibly crumble under the formation).
- [ ] **Step 2:** Verify: `./validate.sh` (invaders section OK). Manual: play until an alien row reaches the shields; shields must lose cells where aliens pass, and bombs must no longer spawn from inside intact bunkers.
- [ ] **Step 3:** Commit: `invaders: erode shields when the formation descends into them`

### Task 3: Auto-pause on tab blur (24 games)

**Files:**
- Modify: all games with `togglePause` (all except `2048` and `pacman`, which have none)

**Interfaces:**
- Produces: uniform behavior — hiding the tab pauses; returning shows the existing pause overlay; resuming is the user's action (existing pause button/key).

- [ ] **Step 1:** In each game's inline script, after `togglePause` is defined, add:

```js
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused && !gameOver) togglePause();
});
```

Adjust variable names (`paused`, `gameOver`) to whatever the game actually uses; skip the call if the game is already paused or over. Do NOT auto-resume on return — the pause overlay already tells the player to resume.
- [ ] **Step 2:** Verify: `./validate.sh` all OK. Manual spot-check 3 games (tetris, invaders, pong): switch tabs, return — game is paused with overlay.
- [ ] **Step 3:** Commit: `pause games automatically when the tab is hidden`

### Task 4: 2048 — tile slide & merge animation

**Files:**
- Modify: `2048/index.html`

**Interfaces:**
- Produces: internal animation state only. Public behavior unchanged: swipe/keys move tiles; score/best/win/over logic untouched.

- [ ] **Step 1:** Rework `move(dx,dy)` to record, per tile, its origin cell and destination cell (and merged-into id), instead of mutating the grid instantly. Render loop interpolates positions over 110ms with easing; merged tiles pop (scale 1→1.12→1) on arrival. New spawns fade in after the slide.
- [ ] **Step 2:** Guard input during animation (ignore moves while `animating` is true, or queue one move). Respect `prefers-reduced-motion`: snap instantly when it matches.
- [ ] **Step 3:** Verify: `./validate.sh` OK. Manual: swipes animate; rapid swipes don't corrupt the board; win/over overlays still appear; best score still saves.
- [ ] **Step 4:** Commit: `2048: animate tile slides, merges, and spawns`

---

## Phase 2 — Shared code

### Task 5: Create assets/arcade.js

**Files:**
- Create: `assets/arcade.js`

**Interfaces:**
- Produces (global `Arcade`, used by Tasks 6–7 and all later tasks):
  - `Arcade.theme.init(toggleEl)` — wires a lights/joystick toggle button (`role="switch"`, `aria-checked`) to `body[data-theme]`, persists to existing key `arcade.theme.v1`, applies saved theme on load. Matches the script currently duplicated in all 27 files.
  - `Arcade.store.load(key, fallback)` / `Arcade.store.save(key, value)` — JSON localStorage with try/catch; `load` returns `fallback` on any error or missing key.
  - `Arcade.audio.enabled()` / `Arcade.audio.beep(name)` — Web Audio oscillator beeps, lazily created AudioContext on first `beep` call after a user gesture; no-ops (never throws) if audio is unavailable. Names → tone specs: `move` (short 220Hz blip), `score` (660Hz), `clear` (rising arpeggio 440→880), `hit` (150Hz square), `lose` (falling 330→110), `power` (two-tone 523/784), `win` (arpeggio 523→659→784→1047). Each ≤150ms, gain ≤0.08.
  - `Arcade.audio.setMuted(bool)` / `Arcade.audio.isMuted()` — persists to `arcade.mute.v1`; `beep` no-ops when muted.
  - `Arcade.roundRect(ctx, x, y, w, h, r)` — path-only rounded rect (does not fill/stroke), matching the existing per-game `roundRect` helpers.

- [ ] **Step 1:** Write `assets/arcade.js` as a plain (non-module) IIFE assigning `window.Arcade`. No dependencies. Copy the theme-toggle logic from any game (e.g. tetris/index.html's second inline script) so behavior is byte-identical.
- [ ] **Step 2:** Verify: `node --check assets/arcade.js` passes.
- [ ] **Step 3:** Commit: `add shared arcade.js with theme, storage, audio, and roundRect helpers`

### Task 6: Migrate all games to arcade.js

**Files:**
- Modify: all 26 `<game>/index.html`

**Interfaces:**
- Consumes: `Arcade.theme.init`, `Arcade.store`, `Arcade.roundRect` from Task 5.
- Produces: each game loads `<script src="../assets/arcade.js"></script>` (plain, non-defer, immediately before the existing `<script src="../metrics.js" defer>`), deletes its inline theme-toggle script, and replaces its local `loadBest`/`saveBest` bodies with `Arcade.store` calls (keep the local function names and best-score keys unchanged so call sites don't move). Replace local `roundRect` definitions with `const roundRect = Arcade.roundRect;` where signatures match; where a game's helper fills/strokes instead of pathing, keep the local one.

- [ ] **Step 1:** Migrate in batches of ~6 games (alphabetical), running `./validate.sh` after each batch. Expected per game: JS syntax OK, headless render OK, theme toggle still works, best score still loads/saves.
- [ ] **Step 2:** Manual check on one migrated game per batch: toggle lights, reload (theme persists), play a game, reload (best persists).
- [ ] **Step 3:** Commit per batch: `migrate <games> to shared arcade.js`

---

## Phase 3 — Sound

### Task 7: Wire audio into gameplay events

**Files:**
- Modify: all 26 `<game>/index.html`

**Interfaces:**
- Consumes: `Arcade.audio.beep(name)` from Task 5.

Event → beep table (fire only on the listed transition, not continuously):

| Game | Event | Beep |
|---|---|---|
| tetris | line clear | `clear`; piece lock | `hit`; level up | `power` |
| snake | eat food | `score`; die | `lose` |
| breakout | brick hit | `hit`; paddle hit | `move`; level clear | `clear` |
| invaders | alien killed | `hit`; player hit | `lose`; wave clear | `clear` |
| 2048 | merge | `score` (pitch scales with tile: use `score` only, no new tones); win | `win` |
| pacman | pellet | `move`; power pellet | `power`; death | `lose` |
| pong | paddle hit | `move`; point scored | `score` |
| frogger | reach goal | `score`; death | `lose` |
| skyhop / hillclimb / rallyrun / roadrider / highwayhero | crash/death | `lose`; milestone/level | `score` |
| memory / simon / connect4 / fifteen / minesweeper / sokoban / whackamole / slingshot / pocketpool / missilecommand / lunarlander / ropedrop | match/hit/score event | `score`; fail/death | `lose`; puzzle solved | `win` |

- [ ] **Step 1:** Add a mute control: reuse each game's existing `.actions` bar — add a small button (`🔊`/`🔇`, `aria-pressed`) calling `Arcade.audio.setMuted`. Keep it hidden on phones only if the game already hides all action buttons there; otherwise show it.
- [ ] **Step 2:** Wire beeps per the table inside each game's existing event sites. No beeps from the render loop.
- [ ] **Step 3:** Verify: `./validate.sh` OK. Manual: one game per category plays with sound; mute button silences and persists across reload; no sound before first interaction.
- [ ] **Step 4:** Commit: `add Web Audio sound effects with persistent mute toggle`

---

## Phase 4 — Gameplay features

### Task 8: Tetris — ghost piece

**Files:**
- Modify: `tetris/index.html`

- [ ] **Step 1:** Before drawing the active piece, compute its landing row by simulating gravity (reuse the existing collision check); draw the same shape at the landing position with 25% alpha fill and dashed ink outline, only when the landing row differs from the current row.
- [ ] **Step 2:** Verify: `./validate.sh` OK; manual — ghost tracks piece and columns, updates on hold/rotate, disappears when piece is at rest.
- [ ] **Step 3:** Commit: `tetris: add ghost piece showing landing position`

### Task 9: Snake — wrap mode toggle + speed chip

**Files:**
- Modify: `snake/index.html`

- [ ] **Step 1:** Add a "Wrap edges" toggle in the side panel (checkbox, persisted via `Arcade.store` under `snake.wrap.v1`, default off = classic walls). When on, head movement wraps modulo GRID instead of dying.
- [ ] **Step 2:** Add a speed chip to the HUD showing current cells/sec, updated when level changes.
- [ ] **Step 3:** Verify: `./validate.sh` OK; manual — wrap mode wraps and still dies on self-bite; classic mode unchanged; toggle persists.
- [ ] **Step 4:** Commit: `snake: add optional wrap-around mode and speed indicator`

### Task 10: Breakout — power-ups

**Files:**
- Modify: `breakout/index.html`

- [ ] **Step 1:** On brick destruction, 12% chance to drop a capsule (falling 3px/frame rounded rect, coral/teal/gold by type). Types: `wide` (paddle 70→105 for 10s), `multi` (spawn 2 extra balls at ±30°), `slow` (ball speed ×0.75 for 8s). Catch by paddle overlap; `beep('power')`; popup label; active effects shown as chips in the HUD with remaining seconds.
- [ ] **Step 2:** Effects expire independently; ball speed returns to base on expiry; multi-ball ends when only one ball remains (game over only when ALL balls are lost).
- [ ] **Step 3:** Verify: `./validate.sh` OK; manual — capsules fall, catch, expire; losing the last ball ends the game.
- [ ] **Step 4:** Commit: `breakout: add wide, multiball, and slow power-ups`

### Task 11: Invaders — UFO bonus ship

**Files:**
- Modify: `invaders/index.html`

- [ ] **Step 1:** Every 20–35s (random), if aliens remain, fly a gold UFO across the top margin (y = 14, speed 60px/s, alternating direction). Player bullet hit: `+100/+250/+500` (random per shot), `beep('power')`, popup, burst particles. UFO leaves silently; no sound loop.
- [ ] **Step 2:** Verify: `./validate.sh` OK; manual — UFO appears, is shootable, awards points, never collides with player.
- [ ] **Step 3:** Commit: `invaders: add UFO bonus ship`

### Task 12: 2048 — undo

**Files:**
- Modify: `2048/index.html`

- [ ] **Step 1:** Keep a stack (max 10) of `{grid, score}` snapshots pushed before each successful move. Add an Undo button in `.actions` and the `u` key; undo pops the stack, restores state, `beep('move')`, disabled (aria-disabled) when stack is empty. Undo does not restore best score.
- [ ] **Step 2:** Verify: `./validate.sh` OK; manual — undo reverts one move at a time down to 10, button disables, new game clears the stack.
- [ ] **Step 3:** Commit: `2048: add 10-step undo`

### Task 13: Resume in-progress games (tetris, 2048, sokoban)

**Files:**
- Modify: `tetris/index.html`, `2048/index.html`, `sokoban/index.html`

**Interfaces:**
- Consumes: `Arcade.store` (Task 5). Keys: `<game>.resume.v1`.

- [ ] **Step 1:** Serialize full game state (board/grid, score, level, and for tetris: queue/hold/bag; for sokoban: level layout index, moves) to `<game>.resume.v1` on every state change; clear the key on game over and on "New game".
- [ ] **Step 2:** On load, if a resume snapshot exists and is structurally valid (version-checked object), show the game's existing overlay pattern with "Resume" / "New game" buttons. Resume restores state paused; New game clears the key.
- [ ] **Step 3:** Verify: `./validate.sh` OK; manual — mid-game reload offers resume; resumed state matches; corrupt/missing snapshot starts a fresh game silently.
- [ ] **Step 4:** Commit: `tetris/2048/sokoban: resume in-progress games after reload`

---

## Phase 5 — Accessibility, consistency, performance

### Task 14: Colorblind redundancy audit

**Files:**
- Modify: games where color is the only differentiator (audit first)

- [ ] **Step 1:** Audit each game: tetris (has MARKS — verify legible), 2048 (numbers — OK), invaders (sprite shapes per type — OK), simon (4 colors only → add a symbol per pad: ●▲■★ drawn on the pad, toggleable, persisted `simon.symbols.v1`), memory (verify card faces are symbols not just colors), breakout power-up capsules (Task 10 — add letter W/M/S inside each capsule), pong/breakout ball vs background (verify contrast in dark theme).
- [ ] **Step 2:** Apply fixes: simon symbols, capsule letters, any contrast failures found (adjust token values, not hardcoded colors).
- [ ] **Step 3:** Verify: `./validate.sh` OK; manual — grayscale-screenshot check (Chrome DevTools rendering → emulate vision deficiency → grayscale) of simon, breakout, 2048, tetris: every distinguishable element still distinguishable.
- [ ] **Step 4:** Commit: `accessibility: shape/symbol redundancy for color-only cues`

### Task 15: Keyboard-only audit + README

**Files:**
- Modify: games lacking full keyboard play; `README.md`

- [ ] **Step 1:** For each game, verify it is playable start-to-finish with keyboard only (start, play, pause, restart). Fix gaps (most likely: games that require tap-to-start — add Enter/Space to start).
- [ ] **Step 2:** Update README's input-methods table to match reality after fixes.
- [ ] **Step 3:** Verify: `./validate.sh` OK; manual — play one fixed game keyboard-only end to end.
- [ ] **Step 4:** Commit: `accessibility: full keyboard playability; update README inputs table`

### Task 16: Visual consistency audit

**Files:**
- Modify: outlier games

- [ ] **Step 1:** Survey all 26 games at 1280×800 and 390×844. Outliers vs the majority style: font (system-ui vs retro monospace split), header layout, HUD chip styling, board-wrap border treatment. Standardize outliers to the majority (retro monospace + ink-bordered header, per memory/sokoban pattern) — change only the outliers, not the majority.
- [ ] **Step 2:** Verify: `./validate.sh` OK; visual pass over the changed games at both viewports.
- [ ] **Step 3:** Commit: `consistency: align outlier games to the shared visual system`

### Task 17: Particle/effect cleanup audit

**Files:**
- Modify: games with unbounded effect arrays

- [ ] **Step 1:** Audit `particles`, `popups`, trails, and similar arrays in all games: confirm each is (a) cleared in `reset()`/`loseLife()`/new-game paths, and (b) capped (splice oldest when length > 200) or naturally bounded by lifetime. Fix any that grow unbounded across waves/levels.
- [ ] **Step 2:** Verify: `./validate.sh` OK; manual — play a long session in the worst offender (invaders waves, tetris levels); memory stable (Chrome task manager).
- [ ] **Step 3:** Commit: `performance: bound and reset particle/effect arrays`

---

## Self-review notes

- Spec coverage: validate.sh fix (T1), invaders shields (T2), blur-pause (T3), 2048 animation (T4), dedup (T5–6), sound (T7), tetris ghost (T8), snake features (T9), breakout power-ups (T10), invaders UFO (T11), 2048 undo (T12), resume (T13), colorblind (T14), keyboard/README (T15), consistency (T16), performance (T17). All findings from the exploration are covered; retracted claims are excluded.
- Out of scope (deliberately): achievements system (best-score popups already exist per game), mid-game resume for real-time games (pause-on-blur covers the tab-switch case), CSS extraction to a shared file (26 games' CSS differs enough that only JS dedup is safe without a redesign).