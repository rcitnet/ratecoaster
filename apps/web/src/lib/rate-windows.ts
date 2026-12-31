import type { RateCoasterClient } from "@ratecoaster/shared";
import { addIsoDays } from "./trip-form.js";

// Keep each response below Next's 2 MB data cache limit. The API includes
// both endpoints, so the fourth window covers the last 95 of 365 nights.
export function orlandoRateWindows(
  client: Pick<RateCoasterClient, "listRates">,
  today: string,
  rateCode: "STANDARD" | "APH",
  firstSeen = false,
) {
  return [0, 90, 180, 270].map(async (offset) => {
    const from = addIsoDays(today, offset);
    const to = addIsoDays(today, offset === 270 ? 364 : offset + 89);
    const { items } = await client.listRates({
      destination: "universal-orlando",
      rateCode,
      limit: 1500,
      firstSeen: firstSeen ? "1" : undefined,
      from,
      to,
    });
    // Demo responses can include dates outside the requested window.
    return items.filter((rate) => rate.stayDate >= from && rate.stayDate <= to);
  });
}
