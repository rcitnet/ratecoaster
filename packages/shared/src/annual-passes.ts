/**
 * Universal Orlando Pass Member (Annual & Season Pass) reference catalog.
 *
 * Reflects the December 2026 program overhaul that rebranded Seasonal, Power,
 * Preferred, and Premier into Bronze, Silver, Gold, and Platinum and introduced
 * 3-Park and 4-Park configurations with Universal Epic Universe access.
 *
 * All prices are pay-in-full adult retail amounts in USD cents before tax.
 */

export type PassTierId = "bronze" | "silver" | "gold" | "platinum";
export type PassResidency = "nonFlorida" | "florida";
export type PassParkCombo = "twoPark" | "threeParkVb" | "threeParkEpic" | "fourPark";

export const UOAP_UPDATED_DATE = "2026-12-11";
/** First date Pass Members with Epic-inclusive passes can visit Epic Universe. */
export const UOAP_EPIC_START_DATE = "2027-01-04";
export const UOAP_MAX_ACTIVE_EPIC_RESERVATIONS = 2;
export const UOAP_UPGRADE_PROMO = {
  startDate: "2026-12-01",
  endDate: "2027-01-31",
} as const;
export const UOAP_VOLCANO_BAY_REOPEN_DATE = "2027-04-01";
export const UOAP_RENEWAL_DISCOUNT_PERCENT = 20;

export interface PassRolloutWindow {
  tier: string;
  formerName: string | null;
  dateLabel: string;
  note: string;
}

export const UOAP_ROLLOUT_WINDOWS: readonly PassRolloutWindow[] = [
  {
    tier: "Platinum",
    formerName: "Premier",
    dateLabel: "December 1, 2026",
    note: "First existing Pass Member upgrade window opened on schedule.",
  },
  {
    tier: "Gold",
    formerName: "Preferred",
    dateLabel: "December 9, 2026",
    note: "Existing Gold / Preferred Pass Members eligible to upgrade (delayed from Dec 6 due to callback volume).",
  },
  {
    tier: "Silver",
    formerName: "Power",
    dateLabel: "December 19, 2026",
    note: "Existing Silver / Power Pass Members eligible to upgrade (delayed from Dec 11).",
  },
  {
    tier: "Bronze",
    formerName: "Seasonal",
    dateLabel: "December 21, 2026",
    note: "Existing Bronze / Seasonal Pass Members eligible to upgrade (delayed from Dec 13).",
  },
  {
    tier: "General public",
    formerName: null,
    dateLabel: "Later in December 2026",
    note: "New Epic-inclusive pass sales open to the general public following existing-member windows; visits begin January 4, 2027.",
  },
] as const;

export interface PassComboPricing {
  twoPark: number;
  twoParkPrior: number;
  threeParkVb: number;
  threeParkVbPrior: number;
  threeParkEpic: number;
  fourPark: number;
}

export interface UoapTier {
  id: PassTierId;
  name: string;
  formerName: string;
  tagline: string;
  pricesCents: Record<PassResidency, PassComboPricing>;
  /** Approximate Florida Resident FlexPay monthly payment for 3-Park Epic (11 payments after down payment). */
  flFlexPay3ParkEpicMonthlyCents: number;
  blockouts: string;
  epicAccessNote: string;
  parking: string;
  earlyParkAdmission: string;
  expressAfter4: string;
  foodMerchDiscount: string;
  hotelDiscount: string;
  hhnPerk: string;
}

export const UOAP_TIERS: readonly UoapTier[] = [
  {
    id: "bronze",
    name: "Bronze Pass",
    formerName: "Seasonal Pass",
    tagline: "Lowest upfront cost for off-peak visits and APH hotel rate access.",
    pricesCents: {
      nonFlorida: {
        twoPark: 44_999,
        twoParkPrior: 42_499,
        threeParkVb: 50_999,
        threeParkVbPrior: 47_499,
        threeParkEpic: 59_999,
        fourPark: 65_999,
      },
      florida: {
        twoPark: 32_999,
        twoParkPrior: 32_499,
        threeParkVb: 38_999,
        threeParkVbPrior: 37_499,
        threeParkEpic: 44_999,
        fourPark: 50_999,
      },
    },
    flFlexPay3ParkEpicMonthlyCents: 2_832,
    blockouts: "Extensive blockouts on holidays, Spring Break, July, and concert dates.",
    epicAccessNote:
      "Requires advance reservation (max 2 active) plus extensive 2027 Epic blockouts (e.g., Mar 15–Apr 3, Jul 1–31, Nov 22–27, Dec 18–31).",
    parking: "Not included",
    earlyParkAdmission: "Not included",
    expressAfter4: "Not included",
    foodMerchDiscount: "None (hotel and select event ticket discounts still apply)",
    hotelDiscount: "Up to 30% off select dates (APH rates)",
    hhnPerk: "Discounts on select HHN tickets",
  },
  {
    id: "silver",
    name: "Silver Pass",
    formerName: "Power Pass",
    tagline: "Fewer blockouts and half-price garage parking for repeat shoulder-season trips.",
    pricesCents: {
      nonFlorida: {
        twoPark: 50_999,
        twoParkPrior: 47_499,
        threeParkVb: 57_999,
        threeParkVbPrior: 53_499,
        threeParkEpic: 69_999,
        fourPark: 76_999,
      },
      florida: {
        twoPark: 38_999,
        twoParkPrior: 37_499,
        threeParkVb: 45_999,
        threeParkVbPrior: 43_499,
        threeParkEpic: 57_999,
        fourPark: 64_999,
      },
    },
    flFlexPay3ParkEpicMonthlyCents: 3_650,
    blockouts: "Peak holiday stretches (Christmas/New Year, Spring Break) and select Volcano Bay dates.",
    epicAccessNote: "Requires advance reservation (max 2 active) and subject to Silver blockout dates.",
    parking: "50% off regular self-parking (after first visit)",
    earlyParkAdmission: "Not included",
    expressAfter4: "Not included",
    foodMerchDiscount: "None (hotel and select ticket discounts still apply)",
    hotelDiscount: "Up to 30% off select dates (APH rates)",
    hhnPerk: "Discounts on select HHN tickets",
  },
  {
    id: "gold",
    name: "Gold Pass",
    formerName: "Preferred Pass",
    tagline: "No USF/IOA blockouts, free self-parking, and 10% food & merch discounts.",
    pricesCents: {
      nonFlorida: {
        twoPark: 66_999,
        twoParkPrior: 62_999,
        threeParkVb: 73_999,
        threeParkVbPrior: 68_999,
        threeParkEpic: 91_999,
        fourPark: 98_999,
      },
      florida: {
        twoPark: 54_999,
        twoParkPrior: 52_999,
        threeParkVb: 61_999,
        threeParkVbPrior: 58_999,
        threeParkEpic: 79_999,
        fourPark: 86_999,
      },
    },
    flFlexPay3ParkEpicMonthlyCents: 5_035,
    blockouts: "No blockouts at USF or IOA; select blockouts apply at Volcano Bay.",
    epicAccessNote:
      "Requires advance reservation (max 2 active); subject to pass-member capacity and applicable calendar rules.",
    parking: "Free regular self-parking (after first visit); 50% off Prime & Valet",
    earlyParkAdmission: "Select days (includes Epic Universe with pass & reservation)",
    expressAfter4: "Not included",
    foodMerchDiscount: "10% off eligible food, beverages, and merchandise",
    hotelDiscount: "Up to 30% off select dates (APH rates)",
    hhnPerk: "Discounts on select HHN tickets",
  },
  {
    id: "platinum",
    name: "Platinum Pass",
    formerName: "Premier Pass",
    tagline: "Zero blockouts, Valet/Prime parking, and Express after 4:00 PM including Epic Universe.",
    pricesCents: {
      nonFlorida: {
        twoPark: 94_999,
        twoParkPrior: 90_499,
        threeParkVb: 107_499,
        threeParkVbPrior: 101_499,
        threeParkEpic: 131_999,
        fourPark: 144_499,
      },
      florida: {
        twoPark: 82_999,
        twoParkPrior: 78_999,
        threeParkVb: 95_499,
        threeParkVbPrior: 89_999,
        threeParkEpic: 119_999,
        fourPark: 132_499,
      },
    },
    flFlexPay3ParkEpicMonthlyCents: 7_552,
    blockouts: "No blockout dates at included parks.",
    epicAccessNote:
      "No blockout dates, but advance reservation is still required (max 2 active) and subject to pass-member allocation.",
    parking: "Free Valet or Prime/regular self-parking (subject to availability)",
    earlyParkAdmission: "Daily (includes Epic Universe with pass & reservation)",
    expressAfter4: "1x per participating ride after 4:00 PM — includes Epic Universe on Epic passes (excludes VB & HHN)",
    foodMerchDiscount: "15% off eligible food, beverages, and merchandise",
    hotelDiscount: "Up to 30% off select dates (APH rates)",
    hhnPerk: "1 complimentary select-night HHN ticket (advance reservation required) + ticket discounts",
  },
] as const;

export function uoapTierById(id: PassTierId): UoapTier {
  return UOAP_TIERS.find((tier) => tier.id === id) ?? UOAP_TIERS[0]!;
}

/** Additional cost to include Epic Universe over the matching non-Epic pass. */
export function uoapEpicAddOnCents(
  tier: UoapTier,
  residency: PassResidency,
  includeVolcanoBay = false
): number {
  const pricing = tier.pricesCents[residency];
  return includeVolcanoBay
    ? pricing.fourPark - pricing.threeParkVb
    : pricing.threeParkEpic - pricing.twoPark;
}

/** Dollar increase on the 2-Park or 3-Park (VB) pass vs pre-December 2026 retail pricing. */
export function uoapPriorIncreaseCents(
  tier: UoapTier,
  residency: PassResidency,
  combo: "twoPark" | "threeParkVb"
): number {
  const pricing = tier.pricesCents[residency];
  return combo === "twoPark"
    ? pricing.twoPark - pricing.twoParkPrior
    : pricing.threeParkVb - pricing.threeParkVbPrior;
}

export interface PassBreakEvenInput {
  tierId: PassTierId;
  residency: PassResidency;
  includeVolcanoBay: boolean;
  /** Number of Epic Universe park days planned over the 12-month pass year. */
  epicDaysPerYear: number;
  /** Standalone 1-day Epic Universe ticket price in cents (e.g., RateCoaster tracked median). */
  oneDayEpicTicketCents: number;
  /** Assumed APH discount percentage on standalone 1-day Epic tickets for 2-Park passholders (default 15%). */
  standaloneEpicPassDiscountPercent?: number;
  /** Total non-Epic admission the single passholder would otherwise buy during the year. */
  avoidedBaseAdmissionCents: number;
  /** Total hotel nights booked at an APH rate using this pass during the year. */
  aphHotelNights: number;
  /** Typical nightly APH room saving before tax in cents. */
  aphNightlySavingCents: number;
}

export interface PassBreakEvenResult {
  nonEpicPassCents: number;
  epicPassCents: number;
  epicUpgradeDeltaCents: number;
  /** Cost of holding the non-Epic pass plus buying standalone discounted 1-day Epic tickets. */
  nonEpicPlusStandaloneEpicCents: number;
  /** Positive when the Epic-inclusive pass saves money over 2-Park/VB + standalone Epic days. */
  epicPassNetSavingsCents: number;
  /** Minimum Epic Universe days per year needed for the Epic-inclusive pass to beat standalone tickets. */
  epicDaysToBreakEven: number;
  /** Estimated room savings across the stay, including ~12.5% hotel tax saved. */
  estimatedHotelSavingsWithTaxCents: number;
  /** Net gain of buying the Epic-inclusive pass vs paying standalone tickets + standard hotel rates. */
  epicPassVsPublicNetSavingsCents: number;
  /** Net gain of buying the non-Epic pass (+ standalone Epic days) vs paying standalone tickets + standard hotel rates. */
  nonEpicPassVsPublicNetSavingsCents: number;
}

export function computePassBreakEven(input: PassBreakEvenInput): PassBreakEvenResult {
  const tier = uoapTierById(input.tierId);
  const pricing = tier.pricesCents[input.residency];
  const nonEpicPassCents = input.includeVolcanoBay ? pricing.threeParkVb : pricing.twoPark;
  const epicPassCents = input.includeVolcanoBay ? pricing.fourPark : pricing.threeParkEpic;
  const epicUpgradeDeltaCents = epicPassCents - nonEpicPassCents;

  const discountPct = input.standaloneEpicPassDiscountPercent ?? 15;
  const discountedEpicDayCents = Math.max(
    1,
    Math.round(input.oneDayEpicTicketCents * (1 - discountPct / 100))
  );
  const standaloneEpicTotalCents = discountedEpicDayCents * Math.max(0, input.epicDaysPerYear);
  const nonEpicPlusStandaloneEpicCents = nonEpicPassCents + standaloneEpicTotalCents;
  const epicPassNetSavingsCents = nonEpicPlusStandaloneEpicCents - epicPassCents;
  const epicDaysToBreakEven = Math.ceil(epicUpgradeDeltaCents / discountedEpicDayCents);

  // Florida sales tax (6.5%) + Orange County occupancy tax (6%) ≈ 12.5% saved on the room discount.
  const estimatedHotelSavingsWithTaxCents = Math.round(
    Math.max(0, input.aphHotelNights) * Math.max(0, input.aphNightlySavingCents) * 1.125
  );

  const publicEpicTotalCents = input.oneDayEpicTicketCents * Math.max(0, input.epicDaysPerYear);
  const publicAdmissionTotalCents = Math.max(0, input.avoidedBaseAdmissionCents) + publicEpicTotalCents;

  const epicPassVsPublicNetSavingsCents =
    publicAdmissionTotalCents + estimatedHotelSavingsWithTaxCents - epicPassCents;
  const nonEpicPassVsPublicNetSavingsCents =
    publicAdmissionTotalCents + estimatedHotelSavingsWithTaxCents - nonEpicPlusStandaloneEpicCents;

  return {
    nonEpicPassCents,
    epicPassCents,
    epicUpgradeDeltaCents,
    nonEpicPlusStandaloneEpicCents,
    epicPassNetSavingsCents,
    epicDaysToBreakEven,
    estimatedHotelSavingsWithTaxCents,
    epicPassVsPublicNetSavingsCents,
    nonEpicPassVsPublicNetSavingsCents,
  };
}
