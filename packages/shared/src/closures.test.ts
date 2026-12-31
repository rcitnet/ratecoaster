import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  CLOSURES,
  attractionClosureOn,
  closureReturnLabel,
  closuresBetween,
  parkClosureOn,
  parkLocalDate,
} from "./closures.js";

describe("announced closures", () => {
  test("covers the first and last closed day and nothing outside them", () => {
    assert.equal(parkClosureOn("volcano-bay", "2026-10-25"), null);
    assert.ok(parkClosureOn("volcano-bay", "2026-10-26"));
    assert.ok(parkClosureOn("volcano-bay", "2027-03-31"));
    assert.equal(parkClosureOn("volcano-bay", "2027-04-01"), null);
    assert.equal(parkClosureOn("epic-universe", "2027-01-28"), null);
  });

  test("matches feed spellings of an attraction", () => {
    assert.ok(attractionClosureOn("islands-of-adventure", "Dudley Do-Right’s Ripsaw Falls®", "2027-02-18"));
    assert.ok(attractionClosureOn("islands-of-adventure", "Popeye & Bluto's Bilge-Rat Barges®", "2027-02-15"));
    assert.equal(attractionClosureOn("islands-of-adventure", "Popeye & Bluto's Bilge-Rat Barges®", "2027-02-16"), null);
  });

  test("lists only closures that overlap a trip, whole parks first", () => {
    const names = closuresBetween("2027-01-28", "2027-02-01").map((c) => c.attraction ?? c.parkName);
    assert.equal(names[0], "Volcano Bay");
    assert.ok(names.includes("Fyre Drill"));
    assert.ok(names.includes("Po Live!"));
    assert.ok(!names.includes("Jurassic Park River Adventure"));
  });

  test("return date is the day after the last closed day", () => {
    assert.equal(closureReturnLabel(parkClosureOn("volcano-bay", "2027-01-01")!), "Apr 1, 2027");
  });

  test("every entry has ordered ISO dates", () => {
    for (const closure of CLOSURES) {
      assert.match(closure.from, /^\d{4}-\d{2}-\d{2}$/);
      if (closure.to) assert.ok(closure.to >= closure.from, closure.attraction ?? closure.parkName);
    }
  });

  test("uses the park's calendar day, not UTC", () => {
    assert.equal(parkLocalDate("America/New_York", new Date("2027-04-01T03:00:00Z")), "2027-03-31");
  });
});
