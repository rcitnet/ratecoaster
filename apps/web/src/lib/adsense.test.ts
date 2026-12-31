import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldLoadAdSense } from "./adsense.js";

test("AdSense loads on editorial guides, home, and vetted content pages", () => {
  for (const path of [
    "/",
    "/guides",
    "/guides/universal-orlando-hotels-compared",
    "/hotels",
    "/hotels/cabana-bay",
    "/deals",
    "/tickets",
    "/annual-passes",
    "/express-pass",
    "/waits",
    "/crowd-calendar",
    "/closures",
    "/about",
  ]) {
    assert.equal(shouldLoadAdSense(path), true, path);
  }
});

test("AdSense stays off private, legal, contact, calculator, thin ride detail, and unknown 404 pages", () => {
  for (const path of [
    "/account",
    "/admin",
    "/admin/status",
    "/auth/error",
    "/contact",
    "/join",
    "/plan",
    "/privacy",
    "/terms",
    "/waits/epic-universe-curse-of-the-werewolf",
    "/does-not-exist",
    "/hotels/cabana-bay/extra",
    "/guides/some-guide/extra",
  ]) {
    assert.equal(shouldLoadAdSense(path), false, path);
  }
});
