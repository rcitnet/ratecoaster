import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computePassBreakEven,
  UOAP_EPIC_START_DATE,
  UOAP_ROLLOUT_WINDOWS,
  UOAP_TIERS,
  uoapEpicAddOnCents,
  uoapPriorIncreaseCents,
  uoapTierById,
} from "./annual-passes.js";
import { propertyTierLabel } from "./schemas/hotels.js";

test("UOAP pricing catalog keeps Volcano Bay and Florida Resident differentials consistent", () => {
  assert.equal(UOAP_TIERS.length, 4);
  assert.equal(UOAP_EPIC_START_DATE, "2027-01-04");

  for (const tier of UOAP_TIERS) {
    const fl = tier.pricesCents.florida;
    const nonFl = tier.pricesCents.nonFlorida;

    // Adding Volcano Bay costs the same on 2-Park and 3-Park Epic passes for each tier.
    assert.equal(fl.threeParkVb - fl.twoPark, fl.fourPark - fl.threeParkEpic);
    assert.equal(nonFl.threeParkVb - nonFl.twoPark, nonFl.fourPark - nonFl.threeParkEpic);
    assert.equal(fl.threeParkVb - fl.twoPark, nonFl.threeParkVb - nonFl.twoPark);

    // Every 2-Park and 3-Park VB pass increased in the December 2026 update.
    assert.ok(uoapPriorIncreaseCents(tier, "nonFlorida", "twoPark") > 0);
    assert.ok(uoapPriorIncreaseCents(tier, "florida", "twoPark") > 0);
    assert.ok(uoapPriorIncreaseCents(tier, "nonFlorida", "threeParkVb") > 0);
    assert.ok(uoapPriorIncreaseCents(tier, "florida", "threeParkVb") > 0);

    // Epic add-on premium is positive and identical whether Volcano Bay is bundled or not.
    assert.equal(
      uoapEpicAddOnCents(tier, "nonFlorida", false),
      uoapEpicAddOnCents(tier, "nonFlorida", true)
    );
    assert.equal(
      uoapEpicAddOnCents(tier, "florida", false),
      uoapEpicAddOnCents(tier, "florida", true)
    );
  }
});

test("UOAP Epic add-on break-even accurately compares 2-Park + 1-day Epic vs 3-Park Epic", () => {
  const bronze = uoapTierById("bronze");
  assert.equal(uoapEpicAddOnCents(bronze, "nonFlorida"), 15_000);
  assert.equal(uoapEpicAddOnCents(bronze, "florida"), 12_000);

  // At $160 1-day Epic (~$136 with 15% APH discount), 1 day is cheaper on 2-Park, 2 days wins on 3-Park Epic.
  const oneDay = computePassBreakEven({
    tierId: "bronze",
    residency: "nonFlorida",
    includeVolcanoBay: false,
    epicDaysPerYear: 1,
    oneDayEpicTicketCents: 16_000,
    avoidedBaseAdmissionCents: 35_000,
    aphHotelNights: 4,
    aphNightlySavingCents: 5_000,
  });
  assert.equal(oneDay.epicDaysToBreakEven, 2);
  assert.ok(oneDay.epicPassNetSavingsCents < 0);

  const twoDays = computePassBreakEven({
    tierId: "bronze",
    residency: "nonFlorida",
    includeVolcanoBay: false,
    epicDaysPerYear: 2,
    oneDayEpicTicketCents: 16_000,
    avoidedBaseAdmissionCents: 35_000,
    aphHotelNights: 4,
    aphNightlySavingCents: 5_000,
  });
  assert.equal(twoDays.epicDaysToBreakEven, 2);
  assert.ok(twoDays.epicPassNetSavingsCents > 0);
  // Hotel saving includes 12.5% tax: 4 * $50 * 1.125 = $225 (22_500 cents)
  assert.equal(twoDays.estimatedHotelSavingsWithTaxCents, 22_500);
});

test("UOAP rollout windows reflect revised December 2026 dates and propertyTierLabel maps current Universal tiers", () => {
  const byTier = new Map(UOAP_ROLLOUT_WINDOWS.map((w) => [w.tier, w.dateLabel]));
  assert.equal(byTier.get("Platinum"), "December 1, 2026");
  assert.equal(byTier.get("Gold"), "December 9, 2026");
  assert.equal(byTier.get("Silver"), "December 19, 2026");
  assert.equal(byTier.get("Bronze"), "December 21, 2026");

  assert.equal(propertyTierLabel("premier"), "Signature Collection");
  assert.equal(propertyTierLabel("preferred"), "Signature Collection");
  assert.equal(propertyTierLabel("value"), "Value Inns & Suites");
  assert.equal(propertyTierLabel("on-site"), "On-Site Resort");
  assert.equal(propertyTierLabel("partner", true), "On-Site Resort");
  assert.equal(propertyTierLabel("partner", false), "Partner hotel");
});
