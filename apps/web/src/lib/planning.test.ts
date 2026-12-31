import assert from "node:assert/strict";
import { test } from "node:test";
import { TripQuote } from "@ratecoaster/shared";
import { expressOptions, hotelLink, median, realDate, tripLink } from "./planning.js";
import { agreement, blockouts } from "./park-days.js";

const hotel = {
  propertyName: "Value",
  propertySlug: "value",
  tier: "value",
  roomTypeName: "Two queens",
  roomTypeId: "room1",
  includesExpressPass: false,
  rooms: 1,
  nights: 2,
  averageNightlyCents: 10000,
  subtotalCents: 20000,
};
const premier = {
  ...hotel,
  propertyName: "Express hotel",
  includesExpressPass: true,
  subtotalCents: 50000,
};
const trip = TripQuote.parse({
  checkIn: "2027-01-31",
  checkOut: "2027-02-02",
  adults: 2,
  children: 1,
  rooms: 1,
  nights: 2,
  tripDays: 3,
  hotel,
  hotelAlternatives: [premier],
  ticket: null,
  origin: null,
  rateCode: "APH",
  passIncludesEpic: true,
  ticketCoveredByPass: true,
  flight: null,
  combinedTotalCents: 20000,
  assumptions: [],
  splitStays: [
    {
      first: { ...premier, subtotalCents: 24000 },
      second: { ...hotel, subtotalCents: 10000 },
      move: "2027-02-01",
    },
  ],
});

test("flexible trip and hotel links preserve guests, stay length, rate, first park day and room", () => {
  const url = new URL(
    tripLink(trip, { flex: 3, parkDays: 2, firstParkOffset: 1 }, "2027-02-01"),
    "https://example.org",
  );
  assert.equal(url.searchParams.get("checkOut"), "2027-02-03");
  assert.equal(url.searchParams.get("passMode"), "aph-epic");
  assert.equal(url.searchParams.get("firstParkOffset"), "1");
  assert.equal(url.searchParams.get("children"), "1");
  assert.match(hotelLink(trip, trip.hotel!), /roomTypeId=room1/);
});

test("split stay includes transfer day and prices each uncovered day for the party", () => {
  const dates = ["2027-02-01", "2027-02-02"];
  const { options } = expressOptions(trip, dates, { [dates[0]!]: 8000, [dates[1]!]: 4000 });
  assert.deepEqual(
    options.map((o) => o.cost),
    [46000, 50000, 56000],
  );
});

test("missing purchased Express prices never count as free", () => {
  const { options } = expressOptions(trip, ["2027-02-02"], {});
  assert.deepEqual(
    options.map((o) => o.cost),
    [50000, null],
  );
});

test("rejects impossible dates and avoids fictional prices for sparse samples", () => {
  assert.equal(realDate("2027-02-29"), false);
  assert.equal(realDate("2028-02-29"), true);
  assert.equal(median([]), null);
  assert.equal(median([100, 200, 150, 500]), 175);
});

test("blockouts depend on park, date, tier and time", () => {
  assert.deepEqual(blockouts("epic-universe", "2027-01-03"), ["All Epic passes"]);
  assert.deepEqual(blockouts("epic-universe", "2027-01-16"), ["Bronze"]);
  assert.deepEqual(blockouts("islands-of-adventure", "2027-01-16"), []);
  assert.deepEqual(blockouts("volcano-bay", "2027-08-08"), ["Silver before 4pm", "Gold before 4pm"]);
});

test("crowd agreement needs ten non-tied comparisons and measures direction", () => {
  const days = [1, 2, 3, 4, 5].map((score) => ({ score, minutes: score * 5 }));
  assert.equal(agreement(days.slice(0, 4)), null);
  assert.equal(agreement(days), 100);
  assert.equal(agreement(days.map((d) => ({ ...d, minutes: 30 - d.minutes }))), 0);
  assert.equal(agreement(days.map((d) => ({ ...d, minutes: 30 }))), null);
});
