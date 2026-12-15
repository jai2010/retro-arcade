import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Minimal browser stubs so the plain-script assets/arcade.js loads under
// node. Each test gets a fresh vm context — node's ESM cache ignores query
// strings, so dynamic import cannot give per-test isolation.
const SRC = readFileSync(new URL("../assets/arcade.js", import.meta.url), "utf8");

function makeEnv() {
  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  const body = { dataset: {} };
  const document = { body };
  const window = { localStorage };
  return { window, document, localStorage, body, store };
}

function loadArcade(env) {
  const sandbox = {
    window: env.window,
    document: env.document,
    localStorage: env.localStorage,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return env.window.Arcade;
}

function fakeButton() {
  return {
    attrs: {},
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(ev, fn) { this.listeners[ev] = fn; }
  };
}

test("store round-trips JSON values and falls back", () => {
  const env = makeEnv();
  const A = loadArcade(env);
  A.store.save("k", { a: 1 });
  // The vm realm has its own Object.prototype; compare via JSON to ignore it.
  assert.deepStrictEqual(JSON.parse(JSON.stringify(A.store.load("k", null))), { a: 1 });
  assert.strictEqual(A.store.load("missing", "fb"), "fb");
});

test("store never throws when localStorage is broken", () => {
  const env = makeEnv();
  const boom = () => { throw new Error("quota"); };
  env.localStorage.setItem = boom;
  env.localStorage.getItem = boom;
  const A = loadArcade(env);
  A.store.save("k", 1);
  assert.strictEqual(A.store.load("k", 0), 0);
});

test("theme.init applies the saved theme and toggles on click", () => {
  const env = makeEnv();
  env.store.set("arcade.theme.v1", "light");
  const A = loadArcade(env);
  const btn = fakeButton();
  A.theme.init(btn);
  assert.strictEqual(env.body.dataset.theme, "light");
  assert.strictEqual(btn.attrs["aria-checked"], "true");
  btn.listeners.click();
  assert.strictEqual(env.body.dataset.theme, "dark");
  assert.strictEqual(btn.attrs["aria-checked"], "false");
  assert.strictEqual(env.store.get("arcade.theme.v1"), "dark");
});

test("theme.init defaults to dark with no saved theme", () => {
  const env = makeEnv();
  const A = loadArcade(env);
  const btn = fakeButton();
  A.theme.init(btn);
  assert.strictEqual(env.body.dataset.theme, "dark");
});

test("mute state persists under arcade.mute.v1", () => {
  const env = makeEnv();
  const A = loadArcade(env);
  assert.strictEqual(A.audio.isMuted(), false);
  A.audio.setMuted(true);
  assert.strictEqual(env.store.get("arcade.mute.v1"), "true");
  const env2 = makeEnv();
  env2.store.set("arcade.mute.v1", "true");
  const A2 = loadArcade(env2);
  assert.strictEqual(A2.audio.isMuted(), true);
});

test("beep is a silent no-op when muted or audio is unavailable", () => {
  const env = makeEnv();
  const A = loadArcade(env);
  A.audio.setMuted(true);
  A.audio.beep("score"); // must not throw without AudioContext
  A.audio.setMuted(false);
  for (const name of ["move", "score", "clear", "hit", "lose", "power", "win"]) {
    A.audio.beep(name); // must not throw without AudioContext
  }
  A.audio.beep("unknown-name"); // unknown names are ignored, never throw
});

test("beep schedules tones within 150ms and gain 0.08", () => {
  const env = makeEnv();
  const events = [];
  function makeParam(owner) {
    return {
      value: 0,
      setValueAtTime(x, t) { events.push([owner, "set", x, t]); },
      linearRampToValueAtTime(x, t) { events.push([owner, "lin", x, t]); },
      exponentialRampToValueAtTime(x, t) { events.push([owner, "exp", x, t]); }
    };
  }
  env.window.AudioContext = class {
    constructor() { this.currentTime = 0; this.destination = {}; }
    createOscillator() {
      return {
        type: "sine",
        frequency: makeParam("freq"),
        connect() {},
        start(t) { events.push(["osc", "start", t]); },
        stop(t) { events.push(["osc", "stop", t]); }
      };
    }
    createGain() { return { gain: makeParam("gain"), connect() {} }; }
  };
  const A = loadArcade(env);
  for (const name of ["move", "score", "clear", "hit", "lose", "power", "win"]) {
    events.length = 0;
    A.audio.beep(name);
    const starts = events.filter(e => e[0] === "osc" && e[1] === "start").map(e => e[2]);
    const stops = events.filter(e => e[0] === "osc" && e[1] === "stop").map(e => e[2]);
    assert.ok(starts.length >= 1, `${name}: starts at least one oscillator`);
    assert.ok(Math.max(...stops) - Math.min(...starts) <= 0.15 + 1e-9,
      `${name}: tone lasts at most 150ms`);
    const gains = events.filter(e => e[0] === "gain").map(e => e[2]);
    for (const g of gains) {
      assert.ok(g <= 0.08 + 1e-9, `${name}: gain stays at or below 0.08`);
    }
  }
});

test("roundRect builds a path without filling or stroking", () => {
  const env = makeEnv();
  const A = loadArcade(env);
  const calls = [];
  const ctx = new Proxy({}, {
    get: (t, prop) => (...args) => { calls.push(prop); }
  });
  A.roundRect(ctx, 0, 0, 10, 10, 3);
  assert.deepStrictEqual(calls,
    ["beginPath", "moveTo", "arcTo", "arcTo", "arcTo", "arcTo", "closePath"]);
});