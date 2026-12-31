import assert from "node:assert/strict";
import { test } from "node:test";
import type { RateCoasterClient } from "@ratecoaster/shared";
import { orlandoRateWindows } from "./rate-windows.js";
import { addIsoDays } from "./trip-form.js";

test("Orlando rate requests cover all 365 nights exactly once across leap day", async () => {
  const today = "2027-12-31";
  for (const rateCode of ["STANDARD", "APH"] as const) {
    const days: string[] = [];
    const client: Pick<RateCoasterClient, "listRates"> = {
      async listRates(query) {
        assert.equal(query.destination, "universal-orlando");
        assert.equal(query.rateCode, rateCode);
        assert.equal(query.limit, 1500);
        assert.equal(query.firstSeen, rateCode === "APH" ? "1" : undefined);
        assert.ok(query.from && query.to && query.to <= addIsoDays(query.from, 94));
        for (let date = query.from; date <= query.to; date = addIsoDays(date, 1)) {
          days.push(date);
        }
        return { items: [], attribution: [] };
      },
    };
    const windows = await Promise.all(orlandoRateWindows(client, today, rateCode, rateCode === "APH"));
    assert.equal(windows.length, 4);
    assert.deepEqual(days, Array.from({ length: 365 }, (_, i) => addIsoDays(today, i)));
  }
});
