(() => {
  "use strict";

  // Shared helpers for every game in the arcade. Plain script, no
  // dependencies: assigns window.Arcade once, loaded before metrics.js.

  const THEME_KEY = "arcade.theme.v1";
  const MUTE_KEY = "arcade.mute.v1";

  // --- store: JSON localStorage, never throws -----------------------------
  const store = {
    load(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw === null || raw === undefined) return fallback;
        return JSON.parse(raw);
      } catch (_) { return fallback; }
    },
    save(key, value) {
      try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
    }
  };

  // --- theme: the lights/joystick toggle, identical to the old inline
  // scripts in each game (raw "light"/"dark" values under arcade.theme.v1).
  const theme = {
    init(btn) {
      if (!btn) return;
      function setTheme(t) {
        document.body.dataset.theme = t;
        btn.setAttribute("aria-checked", String(t === "light"));
        try { window.localStorage.setItem(THEME_KEY, t); } catch (_) {}
      }
      let saved = "dark";
      try { saved = window.localStorage.getItem(THEME_KEY) || "dark"; } catch (_) {}
      setTheme(saved === "light" ? "light" : "dark");
      btn.addEventListener("click", () => {
        setTheme(document.body.dataset.theme === "dark" ? "light" : "dark");
      });
    }
  };

  // --- audio: short Web Audio beeps, lazily created on first use ----------
  // Tone specs: frequency (Hz), duration (s), optional glide target,
  // optional waveform. Every beep is <=150ms total at gain <=0.08.
  const TONES = {
    move:  [{ f: 220, d: 0.06, type: "square" }],
    score: [{ f: 660, d: 0.09, type: "square" }],
    clear: [{ f: 440, d: 0.06 }, { f: 880, d: 0.08 }],
    hit:   [{ f: 150, d: 0.08, type: "square" }],
    lose:  [{ f: 330, to: 110, d: 0.15 }],
    power: [{ f: 523, d: 0.07 }, { f: 784, d: 0.07 }],
    win:   [{ f: 523, d: 0.035 }, { f: 659, d: 0.035 }, { f: 784, d: 0.035 }, { f: 1047, d: 0.035 }]
  };

  let ctx = null;
  let muted = false;
  try { muted = window.localStorage.getItem(MUTE_KEY) === "true"; } catch (_) {}

  function getCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (_) { return null; }
    return ctx;
  }

  const audio = {
    enabled() { return !muted; },
    isMuted() { return muted; },
    setMuted(value) {
      muted = !!value;
      try { window.localStorage.setItem(MUTE_KEY, muted ? "true" : "false"); } catch (_) {}
    },
    beep(name) {
      if (muted) return;
      const spec = TONES[name];
      if (!spec) return;
      const ac = getCtx();
      if (!ac) return;
      try {
        if (ac.state === "suspended" && ac.resume) ac.resume();
        const master = ac.createGain();
        master.gain.value = 0.08;
        master.connect(ac.destination);
        let t = ac.currentTime;
        for (const note of spec) {
          const osc = ac.createOscillator();
          osc.type = note.type || "sine";
          const g = ac.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.08, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + note.d);
          osc.frequency.setValueAtTime(note.f, t);
          if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, t + note.d);
          osc.connect(g);
          g.connect(master);
          osc.start(t);
          osc.stop(t + note.d);
          t += note.d;
        }
      } catch (_) {}
    },
    // Bind a mute button: syncs icon + aria-pressed to the stored state,
    // toggles on click. Null-safe so games without a button are fine.
    initMute(btn) {
      if (!btn) return;
      const sync = () => {
        btn.textContent = muted ? "🔇" : "🔊";
        btn.setAttribute("aria-pressed", String(muted));
        btn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
      };
      sync();
      btn.addEventListener("click", () => { audio.setMuted(!muted); sync(); });
    }
  };

  // --- roundRect: path-only rounded rectangle (matches the per-game
  // helpers, but takes the context as its first argument).
  function roundRect(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  window.Arcade = { theme, store, audio, roundRect };
})();