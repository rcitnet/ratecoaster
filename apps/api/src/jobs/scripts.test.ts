import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Cron runs `npm run collect:prod -- --only <collector>`. When a root script
 * forwards to another `npm run`, npm keeps any flag that follows unless the
 * script ends in `--`. Without it `--only` vanished and every scheduled line
 * ran every collector.
 */
test("root scripts that cron passes flags to forward them", () => {
  const root = JSON.parse(readFileSync(new URL("../../../../package.json", import.meta.url), "utf8"));
  const cron = readFileSync(new URL("../../../../deploy/ratecoaster.cron", import.meta.url), "utf8");
  const forwarded = [...cron.matchAll(/npm run ([\w:]+) -- /g)].map((match) => match[1]!);
  assert.ok(forwarded.includes("collect:prod"));
  for (const name of new Set(forwarded)) {
    const script: string = root.scripts[name];
    if (/^npm run\b/.test(script)) assert.match(script, / --$/, `${name} would swallow its flags`);
  }
});
