import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { extraAdultNightlyCents, guestsPerRoom, isAccessibleRoom, roomFitsGuests } from "./occupancy.js";

describe("party pricing", () => {
  test("children are free and each adult past two per room is charged", () => {
    assert.equal(extraAdultNightlyCents("cabana-bay", { adults: 2, children: 2, rooms: 1 }), 0);
    assert.equal(extraAdultNightlyCents("cabana-bay", { adults: 4, children: 0, rooms: 1 }), 4_000);
    assert.equal(extraAdultNightlyCents("portofino-bay", { adults: 3, children: 1, rooms: 1 }), 5_500);
    assert.equal(extraAdultNightlyCents("portofino-bay", { adults: 4, children: 0, rooms: 2 }), 0);
  });
  test("an unknown hotel is unknown, not free", () => {
    assert.equal(extraAdultNightlyCents("somewhere", { adults: 3, children: 0, rooms: 1 }), null);
    assert.equal(extraAdultNightlyCents("somewhere", { adults: 2, children: 0, rooms: 1 }), 0);
  });
  test("a stated capacity beats what the room name implies", () => {
    assert.equal(guestsPerRoom({ adults: 3, children: 2, rooms: 2 }), 3);
    assert.equal(roomFitsGuests({ name: "Standard 2 Queen Beds", maxOccupancy: 4 }, 5), false);
    assert.equal(roomFitsGuests({ name: "Standard 1 King Bed", maxOccupancy: null }, 4), false);
    assert.equal(roomFitsGuests({ name: "Family Suite Interior Entry", maxOccupancy: null }, 6), true);
  });
  test("recognises every accessible room wording in the catalogue", () => {
    for (const name of [
      "Standard Hearing Accessible 2 Queen Beds",
      "Club 2-Bedroom Mobility Accessible Governatore Suite w/ADA Tub",
      "Pool Fam Ste Ext Ent Mobility/Hearing Accessible w/ Roll-In Shwr",
    ]) assert.equal(isAccessibleRoom(name), true, name);
    assert.equal(isAccessibleRoom("Poolside 2 Queen Beds"), false);
  });
});
