"use client";

import { useMemo, useState } from "react";
import {
  centsToDisplay,
  computePassBreakEven,
  UOAP_MAX_ACTIVE_EPIC_RESERVATIONS,
  UOAP_RENEWAL_DISCOUNT_PERCENT,
  UOAP_ROLLOUT_WINDOWS,
  UOAP_TIERS,
  uoapEpicAddOnCents,
  uoapPriorIncreaseCents,
  type PassResidency,
  type PassTierId,
} from "@ratecoaster/shared";

export interface AnnualPassMarketBenchmarks {
  /** Median tracked 1-day adult Epic Universe ticket in cents, or null if not yet collected. */
  epicOneDayMedianCents: number | null;
  /** Lowest tracked 1-day adult Epic Universe ticket in cents. */
  epicOneDayLowCents: number | null;
  /** Median tracked 3-day Park-to-Park adult ticket in cents. */
  threeDayPtpMedianCents: number | null;
  /** Median tracked nightly APH hotel saving across Orlando properties in cents. */
  aphHotelNightlySavingMedianCents: number | null;
}

const DEFAULT_EPIC_ONE_DAY_CENTS = 15_900;
const DEFAULT_BASE_ADMISSION_CENTS = 34_000;
const DEFAULT_APH_SAVING_CENTS = 4_500;

function formatExactCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  const formatted = `$${dollars.toLocaleString("en-US")}.${String(remainder).padStart(2, "0")}`;
  return negative ? `-${formatted}` : formatted;
}

function formatSignedDollars(cents: number): string {
  const abs = centsToDisplay(Math.abs(cents));
  if (cents > 0) return `+${abs}`;
  if (cents < 0) return `-${abs}`;
  return "$0";
}

export function AnnualPassExplorer({
  benchmarks,
}: {
  benchmarks: AnnualPassMarketBenchmarks;
}) {
  const [residency, setResidency] = useState<PassResidency>("nonFlorida");
  const [tierId, setTierId] = useState<PassTierId>("bronze");
  const [includeVolcanoBay, setIncludeVolcanoBay] = useState(false);
  const [epicDaysPerYear, setEpicDaysPerYear] = useState(2);
  const [aphHotelNights, setAphHotelNights] = useState(4);

  const oneDayEpicCents = benchmarks.epicOneDayMedianCents ?? DEFAULT_EPIC_ONE_DAY_CENTS;
  const aphSavingCents = benchmarks.aphHotelNightlySavingMedianCents ?? DEFAULT_APH_SAVING_CENTS;
  const [avoidedBaseDollars, setAvoidedBaseDollars] = useState(
    Math.round((benchmarks.threeDayPtpMedianCents ?? DEFAULT_BASE_ADMISSION_CENTS) / 100)
  );

  const selectedTier = useMemo(
    () => UOAP_TIERS.find((tier) => tier.id === tierId) ?? UOAP_TIERS[0]!,
    [tierId]
  );

  const result = useMemo(
    () =>
      computePassBreakEven({
        tierId,
        residency,
        includeVolcanoBay,
        epicDaysPerYear,
        oneDayEpicTicketCents: oneDayEpicCents,
        avoidedBaseAdmissionCents: avoidedBaseDollars * 100,
        aphHotelNights,
        aphNightlySavingCents: aphSavingCents,
      }),
    [
      tierId,
      residency,
      includeVolcanoBay,
      epicDaysPerYear,
      oneDayEpicCents,
      avoidedBaseDollars,
      aphHotelNights,
      aphSavingCents,
    ]
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 36 }}>
      {/* Residency switcher + key policy callouts */}
      <section aria-labelledby="uoap-pricing-heading">
        <div className="refresh-section-head">
          <div>
            <p className="refresh-eyebrow">December 2026 overhaul</p>
            <h2 id="uoap-pricing-heading">Pass Member prices across all 4 tiers</h2>
            <p className="muted">
              Pay-in-full adult retail prices before tax. Toggle residency to compare out-of-state
              and Florida Resident pricing side by side.
            </p>
          </div>
          <div className="chips" role="group" aria-label="Residency pricing" style={{ margin: 0 }}>
            <button
              type="button"
              className={`chip ${residency === "nonFlorida" ? "on" : ""}`}
              aria-pressed={residency === "nonFlorida"}
              onClick={() => setResidency("nonFlorida")}
            >
              Non-Florida Resident
            </button>
            <button
              type="button"
              className={`chip ${residency === "florida" ? "on" : ""}`}
              aria-pressed={residency === "florida"}
              onClick={() => setResidency("florida")}
            >
              Florida Resident
            </button>
          </div>
        </div>

        <div className="notice" style={{ marginBottom: 20 }}>
          {residency === "nonFlorida" ? (
            <>
              <b>FlexPay change for out-of-state buyers:</b> Universal ended monthly FlexPay for
              new non-Florida Resident pass purchases. New out-of-state passes must be paid in full
              at checkout.
            </>
          ) : (
            <>
              <b>Florida Resident perks:</b> Florida Residents save $120–$150 per pass and retain
              monthly FlexPay (down payment + 11 monthly installments; valid Florida ID required).
            </>
          )}
        </div>

        <div className="table-wrap" tabIndex={0} role="region" aria-label="Universal Orlando Annual Pass prices">
          <table>
            <thead>
              <tr>
                <th>Tier (Former Name)</th>
                <th className="num">2-Park (USF + IOA)</th>
                <th className="num">3-Park (+ Volcano Bay)</th>
                <th className="num">3-Park (+ Epic Universe)</th>
                <th className="num">4-Park (All Parks)</th>
                <th className="num">Epic Add-On</th>
              </tr>
            </thead>
            <tbody>
              {UOAP_TIERS.map((tier) => {
                const prices = tier.pricesCents[residency];
                const inc2p = uoapPriorIncreaseCents(tier, residency, "twoPark");
                const inc3pVb = uoapPriorIncreaseCents(tier, residency, "threeParkVb");
                const epicDelta = uoapEpicAddOnCents(tier, residency, false);
                return (
                  <tr key={tier.id}>
                    <td>
                      <strong>{tier.name}</strong>
                      <div className="tiny muted">Formerly {tier.formerName}</div>
                    </td>
                    <td className="num">
                      <strong>{formatExactCents(prices.twoPark)}</strong>
                      <div className="tiny muted">
                        was {formatExactCents(prices.twoParkPrior)} ({formatSignedDollars(inc2p)})
                      </div>
                    </td>
                    <td className="num">
                      <strong>{formatExactCents(prices.threeParkVb)}</strong>
                      <div className="tiny muted">
                        was {formatExactCents(prices.threeParkVbPrior)} ({formatSignedDollars(inc3pVb)})
                      </div>
                    </td>
                    <td className="num">
                      <strong>{formatExactCents(prices.threeParkEpic)}</strong>
                      {residency === "florida" ? (
                        <div className="tiny muted">
                          ~{formatExactCents(tier.flFlexPay3ParkEpicMonthlyCents)}/mo FlexPay
                        </div>
                      ) : (
                        <div className="tiny muted">Pay in full</div>
                      )}
                    </td>
                    <td className="num">
                      <strong>{formatExactCents(prices.fourPark)}</strong>
                      <div className="tiny muted">VB reopens by Apr 1, 2027</div>
                    </td>
                    <td className="num">
                      <span className="badge badge-purple">{formatSignedDollars(epicDelta)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="tiny muted" style={{ marginTop: 10 }}>
          Epic Universe Pass Member visits begin <b>January 4, 2027</b> and require an advance
          reservation on every tier (maximum {UOAP_MAX_ACTIVE_EPIC_RESERVATIONS} active reservations
          at a time). Existing paid-in-full Pass Members renewing within 30 days of expiration still
          receive a {UOAP_RENEWAL_DISCOUNT_PERCENT}% renewal discount.
        </p>
      </section>

      {/* Interactive Break-Even Calculator */}
      <section aria-labelledby="uoap-calculator-heading">
        <div className="refresh-section-head">
          <div>
            <p className="refresh-eyebrow">Live break-even calculator</p>
            <h2 id="uoap-calculator-heading">Is the Epic Universe pass worth it for your trips?</h2>
            <p className="muted">
              Uses{" "}
              {benchmarks.epicOneDayMedianCents
                ? `RateCoaster's tracked ${centsToDisplay(oneDayEpicCents)} median 1-day Epic Universe ticket`
                : `a ${centsToDisplay(oneDayEpicCents)} planning baseline for 1-day Epic Universe`}{" "}
              and{" "}
              {benchmarks.aphHotelNightlySavingMedianCents
                ? `our tracked ${centsToDisplay(aphSavingCents)}/night median APH hotel saving`
                : `a ${centsToDisplay(aphSavingCents)}/night APH hotel saving baseline`}
              .
            </p>
          </div>
        </div>

        <div className="card" style={{ padding: 22 }}>
          <div className="grid grid-3" style={{ gap: 16, alignItems: "end" }}>
            <label>
              <div className="tiny muted" style={{ fontWeight: 700, marginBottom: 6 }}>
                PASS TIER
              </div>
              <select
                className="field"
                value={tierId}
                onChange={(e) => setTierId(e.target.value as PassTierId)}
              >
                {UOAP_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.name} (ex-{tier.formerName.replace(" Pass", "")})
                  </option>
                ))}
              </select>
            </label>

            <label>
              <div className="tiny muted" style={{ fontWeight: 700, marginBottom: 6 }}>
                VOLCANO BAY INCLUDED?
              </div>
              <select
                className="field"
                value={includeVolcanoBay ? "yes" : "no"}
                onChange={(e) => setIncludeVolcanoBay(e.target.value === "yes")}
              >
                <option value="no">No — compare 2-Park vs 3-Park Epic</option>
                <option value="yes">Yes — compare 3-Park VB vs 4-Park</option>
              </select>
            </label>

            <label>
              <div className="tiny muted" style={{ fontWeight: 700, marginBottom: 6 }}>
                EPIC UNIVERSE DAYS / YEAR
              </div>
              <input
                className="field"
                type="number"
                min={0}
                max={30}
                value={epicDaysPerYear}
                onChange={(e) => setEpicDaysPerYear(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
              />
            </label>

            <label>
              <div className="tiny muted" style={{ fontWeight: 700, marginBottom: 6 }}>
                USF/IOA TICKETS REPLACED ($ / YR)
              </div>
              <input
                className="field"
                type="number"
                min={0}
                max={3000}
                step={25}
                value={avoidedBaseDollars}
                onChange={(e) =>
                  setAvoidedBaseDollars(Math.max(0, Math.min(3000, Number(e.target.value) || 0)))
                }
              />
            </label>

            <label>
              <div className="tiny muted" style={{ fontWeight: 700, marginBottom: 6 }}>
                ON-SITE HOTEL NIGHTS AT APH RATE
              </div>
              <input
                className="field"
                type="number"
                min={0}
                max={45}
                value={aphHotelNights}
                onChange={(e) => setAphHotelNights(Math.max(0, Math.min(45, Number(e.target.value) || 0)))}
              />
            </label>

            <div className="tiny muted" style={{ lineHeight: 1.5 }}>
              Selected: <b>{selectedTier.name}</b> ({residency === "florida" ? "FL" : "Non-FL"}).
              Assumes ~15% APH discount on standalone 1-day Epic tickets and ~12.5% hotel tax saved
              on APH room discounts.
            </div>
          </div>

          <div className="grid grid-3" style={{ gap: 16, marginTop: 22 }}>
            <div
              className="card"
              style={{
                background: result.epicPassNetSavingsCents >= 0 ? "var(--teal-tint)" : "var(--coral-tint)",
                borderColor: "transparent",
              }}
            >
              <div
                className="tiny"
                style={{
                  fontWeight: 700,
                  color: result.epicPassNetSavingsCents >= 0 ? "#077368" : "#b03514",
                }}
              >
                {result.epicPassNetSavingsCents >= 0
                  ? "EPIC PASS BEATS 2-PARK + 1-DAY TICKETS BY"
                  : "2-PARK + 1-DAY EPIC TICKETS COSTS LESS BY"}
              </div>
              <div
                className="cal-price"
                style={{
                  fontSize: 30,
                  color: result.epicPassNetSavingsCents >= 0 ? "#077368" : "#b03514",
                }}
              >
                {centsToDisplay(Math.abs(result.epicPassNetSavingsCents))}
              </div>
              <div className="tiny muted">
                Epic add-on is {centsToDisplay(result.epicUpgradeDeltaCents)}; breaks even at{" "}
                <b>{result.epicDaysToBreakEven} Epic day{result.epicDaysToBreakEven === 1 ? "" : "s"}/year</b>
              </div>
            </div>

            <div
              className="card"
              style={{ background: "var(--blue-tint)", borderColor: "transparent" }}
            >
              <div className="tiny" style={{ fontWeight: 700, color: "var(--blue-dark)" }}>
                EST. APH HOTEL SAVINGS ({aphHotelNights} NIGHT{aphHotelNights === 1 ? "" : "S"})
              </div>
              <div className="cal-price" style={{ fontSize: 30, color: "var(--blue-dark)" }}>
                {centsToDisplay(result.estimatedHotelSavingsWithTaxCents)}
              </div>
              <div className="tiny muted">
                Includes ~12.5% Florida + Orange County hotel tax saved
              </div>
            </div>

            <div
              className="card"
              style={{
                background:
                  result.epicPassVsPublicNetSavingsCents >= 0
                    ? "var(--purple-tint)"
                    : "var(--yellow-tint)",
                borderColor: "transparent",
              }}
            >
              <div className="tiny" style={{ fontWeight: 700, color: "var(--ink)" }}>
                EPIC PASS VS PUBLIC TICKETS + HOTELS
              </div>
              <div className="cal-price" style={{ fontSize: 30, color: "var(--ink)" }}>
                {formatSignedDollars(result.epicPassVsPublicNetSavingsCents)}
              </div>
              <div className="tiny muted">
                Pass cost {formatExactCents(result.epicPassCents)} vs{" "}
                {centsToDisplay(
                  avoidedBaseDollars * 100 +
                    oneDayEpicCents * epicDaysPerYear +
                    result.estimatedHotelSavingsWithTaxCents
                )}{" "}
                in replaced tickets + room savings
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            <a className="btn btn-primary btn-sm" href="/plan?rateCode=APH&passIncludesEpic=true">
              Price a trip with an Epic pass
            </a>
            <a className="btn btn-ghost btn-sm" href="/hotels?rateCode=APH">
              Check live APH hotel rates
            </a>
            <a className="btn btn-ghost btn-sm" href="/tickets?product=uor-1-day-epic-universe">
              See 1-day Epic ticket calendar
            </a>
          </div>
        </div>
      </section>

      {/* Tier Perks Comparison */}
      <section aria-labelledby="uoap-perks-heading">
        <div className="refresh-section-head">
          <div>
            <p className="refresh-eyebrow">What each tier includes</p>
            <h2 id="uoap-perks-heading">Perks, blockouts &amp; Express comparison</h2>
          </div>
        </div>

        <div className="table-wrap" tabIndex={0} role="region" aria-label="Universal Orlando Annual Pass perks comparison">
          <table>
            <thead>
              <tr>
                <th>Benefit</th>
                {UOAP_TIERS.map((tier) => (
                  <th key={tier.id}>
                    {tier.name}
                    <div className="tiny muted" style={{ fontWeight: 500 }}>
                      ex-{tier.formerName.replace(" Pass", "")}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Blockout dates</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.blockouts}</td>)}
              </tr>
              <tr>
                <td><strong>Epic Universe access</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.epicAccessNote}</td>)}
              </tr>
              <tr>
                <td><strong>Express after 4:00 PM</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.expressAfter4}</td>)}
              </tr>
              <tr>
                <td><strong>Early Park Admission</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.earlyParkAdmission}</td>)}
              </tr>
              <tr>
                <td><strong>Garage parking</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.parking}</td>)}
              </tr>
              <tr>
                <td><strong>Food &amp; merch discounts</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.foodMerchDiscount}</td>)}
              </tr>
              <tr>
                <td><strong>Hotel APH discounts</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.hotelDiscount}</td>)}
              </tr>
              <tr>
                <td><strong>Halloween Horror Nights</strong></td>
                {UOAP_TIERS.map((tier) => <td key={tier.id}>{tier.hhnPerk}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Phased Rollout & Upgrade Windows */}
      <section aria-labelledby="uoap-rollout-heading">
        <div className="refresh-section-head">
          <div>
            <p className="refresh-eyebrow">Upgrade timeline</p>
            <h2 id="uoap-rollout-heading">December 2026 rollout &amp; prorated upgrade window</h2>
            <p className="muted">
              Existing Pass Members upgrading between <b>December 1, 2026</b> and{" "}
              <b>January 31, 2027</b> receive a prorated credit based on their original pass price
              and remaining unused months (capped at 12 months). Note that upgrading{" "}
              <b>resets your 12-month expiration date</b> to the date of upgrade rather than
              extending your old term. Paid-in-full members inside their renewal window can upgrade
              online; FlexPay and out-of-window upgrades require a phone callback or Guest Services.
            </p>
          </div>
        </div>

        <div className="grid grid-3" style={{ gap: 14 }}>
          {UOAP_ROLLOUT_WINDOWS.map((window) => (
            <article key={window.tier} className="card">
              <span className="badge badge-blue">{window.dateLabel}</span>
              <h3 style={{ marginTop: 10 }}>
                {window.tier}
                {window.formerName ? (
                  <span className="tiny muted" style={{ fontWeight: 500, marginLeft: 6 }}>
                    (ex-{window.formerName})
                  </span>
                ) : null}
              </h3>
              <p className="muted" style={{ marginTop: 6, marginBottom: 0, fontSize: 14 }}>
                {window.note}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
