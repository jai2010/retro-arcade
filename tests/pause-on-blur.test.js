import { test } from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const games = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((name) => {
    try {
      return readFileSync(`${root}${name}/index.html`, "utf8").includes("function togglePause");
    } catch {
      return false;
    }
  });

test("every game with togglePause auto-pauses when the tab is hidden", () => {
  assert.ok(games.length >= 24, `expected 24+ games with togglePause, found ${games.length}`);
  const missing = games.filter((name) => {
    const html = readFileSync(`${root}${name}/index.html`, "utf8");
    return !/visibilitychange[\s\S]{0,300}togglePause\(\)/.test(html);
  });
  assert.deepStrictEqual(missing, [], "games missing visibilitychange auto-pause");
});