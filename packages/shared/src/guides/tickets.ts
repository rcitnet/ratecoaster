import type { GuideContent } from "./types.js";

export const TICKET_GUIDES: GuideContent[] = [
  {
    slug: "understanding-universal-ticket-pricing",
    title: "Universal Orlando Ticket Prices by Date (2027 Guide)",
    summary:
      "Why the same Universal Orlando ticket changes price by date, how 2027 Epic Universe rules work, and how to pick the cheapest ticket length.",
    category: "tickets",
    published: "2026-08-21",
    updated: "2026-12-31",
    takeaways: [
      "Universal Orlando tickets are priced by the date of first use. The same ticket costs more on high-demand dates.",
      "The per-day cost falls steeply as days are added, most of all between one day and three.",
      "For 2026 and 2027 dates, standard tickets of three days or more include Epic Universe on more than one day. Two-day tickets do not.",
      "Compare multi-day tickets by their whole-ticket total. A low per-day figure is not the amount you pay.",
    ],
    live: "ticket-range",
    sections: [
      {
        heading: "Product and start date both set the price",
        paragraphs: [
          "A Universal Orlando ticket has two parts that determine its price. The product is the combination of length and park access, such as a one-day one-park ticket or a three-day Park-to-Park ticket. The start date is the first day you will use it. Universal publishes a price for each product on each start date, and those prices rise with expected demand.",
          "Two consequences follow. Two products on the same day are not interchangeable, so a cheaper product is cheaper because it does less. And the same product on two different days is not the same price, so moving the first park day by a day or two can change the total for a family by a noticeable amount without changing anything else about the trip.",
          "Single-day tickets are valid only on the date chosen. Multi-day tickets start on the chosen date and must be used within a set window after it, which Universal states on the ticket. Check that window if your park days are spread out across a longer holiday.",
        ],
      },
      {
        heading: "The products, in plain terms",
        paragraphs: [
          "Universal's ticket names are long, but they are built from a small number of choices.",
        ],
        bullets: [
          "Length: one to five days for most visitors, with longer tickets sold in some markets.",
          "One park per day, or Park-to-Park. A one-park-per-day ticket lets you visit a different park each day but not two on the same day. Park-to-Park lets you move between parks on the same day.",
          "Which parks: Universal Studios Florida and Islands of Adventure are the base. Epic Universe is included on some tickets and sold as a one-day ticket by itself. Volcano Bay is an add-on when the water park is operating.",
          "Guest category: adult prices apply from age ten, child prices from three to nine, and children under three do not need a ticket.",
        ],
        after: [
          "RateCoaster tracks adult and child prices separately for each product, and the [ticket calendar](/tickets) lets you switch between them.",
        ],
      },
      {
        heading: "What changed for Epic Universe in 2026 and 2027",
        paragraphs: [
          "When Epic Universe opened in May 2025, multi-day tickets treated it as a single-visit add-on. A ticket of any length included one day at Epic Universe and no more, and there was no park-hopping into it.",
          "For 2026 and 2027 dates Universal changed that. Standard tickets of three days or longer now include Epic Universe on more than one day, and there is a three-park Park-to-Park option that covers Universal Studios Florida, Islands of Adventure and Epic Universe. Watch the fine print on promotional 3-day bundles (such as Florida Resident offers), some of which remain one-park-per-day. Two-day tickets were left out of the multi-day Epic change: a two-day visit that includes Epic is still a day at the original parks plus a single day at Epic Universe.",
          "For planning, that makes three days the natural minimum for a trip that wants proper time at all three theme parks. It also changes the sum for a two-day visitor, who may find that the three-day ticket costs little more than the two-day one on their dates and removes the one-visit limit.",
        ],
      },
      {
        heading: "Per-day price and whole-ticket price",
        paragraphs: [
          "Universal advertises multi-day tickets with a per-day figure, because it looks small. The amount charged is the whole ticket. A five-day ticket at a low per-day rate is still five days of admission.",
          "RateCoaster shows multi-day products as the whole-ticket total with the per-day figure beside it for reference. That is the right way round for budgeting, and it also makes the shape of the discount obvious. Adding a third day to a two-day ticket typically costs a fraction of the first day. Adding a fifth to a four-day ticket costs less again. If you are unsure between two lengths, the longer one is usually a small premium for a much more relaxed trip.",
          "The trade is against everything else that an extra day costs: another hotel night, another day of food, and possibly another day of Express. A longer ticket only saves money if it lets you skip Express by spreading rides over more time, which it often does.",
        ],
      },
      {
        heading: "Fit the ticket to the itinerary",
        paragraphs: [
          "The [trip planner](/plan) counts the park days in a visit and looks for the closest tracked ticket length that does not exceed it. It then favours broader park access before comparing price. If there is no exact length, it tells you how many trip days are not covered instead of quietly presenting a partial match as complete.",
          "Treat its suggestion as a starting point. Arrival and departure days are not always park days, and a pool day or a rest day in the middle of a week is a good idea with children. A ticket one day shorter than the trip is frequently the right choice.",
        ],
        bullets: [
          "Count the days you will actually enter a park.",
          "Decide whether any day needs two parks. If none does, one park per day is enough.",
          "Decide how many days you want at Epic Universe. More than one points to a three-day or longer ticket.",
          "Price the first park day on the calendar, then the day before and after it.",
        ],
      },
      {
        heading: "Pass Member trips need a different assumption",
        paragraphs: [
          "In December 2026 Universal Orlando overhauled its annual pass program, renaming the tiers to Bronze, Silver, Gold and Platinum and adding 3-Park and 4-Park configurations that include Epic Universe (with Pass Member Epic visits starting January 4, 2027, subject to advance reservations and a two-reservation cap).",
          "If your party holds a 2-Park or Volcano Bay-only pass, admission to Universal Studios Florida and Islands of Adventure is covered on dates your tier allows and Epic Universe is still bought separately as a dated one-day ticket. If your party holds an Epic-inclusive pass, admission is covered across all three theme parks from January 4, 2027 onward—so the [trip planner](/plan) now lets you tell it whether your pass includes Epic Universe. Full tier pricing and break-even math live on the [Annual Passes page](/annual-passes) and in our [Epic Universe Annual Pass guide](/guides/universal-orlando-annual-pass-prices-epic-universe).",
        ],
      },
      {
        heading: "When to buy",
        paragraphs: [
          "Ticket prices for a given date are set well ahead and change less often than hotel rates. Waiting rarely produces a lower price for the same date, and Universal raises prices across the board from time to time, which can land between the day you looked and the day you bought. Tickets bought at the gate have also generally cost more than the same ticket bought online in advance.",
          "The practical advice is to buy once the dates are firm. If the dates are not firm, set a watch on the date you are leaning toward from the [ticket calendar](/tickets) and you will be told if its price changes.",
        ],
      },
    ],
    faq: [
      {
        question: "Why do Universal Orlando ticket prices change by date?",
        answer:
          "Universal uses date-based pricing. Each ticket product has a published price for each start date, and prices are higher on dates with higher expected demand such as weekends, school holidays and Christmas.",
      },
      {
        question: "Do multi-day Universal tickets include Epic Universe?",
        answer:
          "For 2026 and 2027 dates, standard tickets of three days or more include Epic Universe on more than one day. Two-day tickets that include Epic allow one day there.",
      },
      {
        question: "What age is a child ticket at Universal Orlando?",
        answer:
          "Child tickets are for ages three to nine. Guests ten and over need an adult ticket, and children under three are admitted free.",
      },
      {
        question: "Is it cheaper to buy Universal tickets in advance?",
        answer:
          "Generally yes. Prices are date-based and set in advance, and gate prices have typically been higher than online prices for the same ticket.",
      },
    ],
    related: [
      "universal-orlando-annual-pass-prices-epic-universe",
      "universal-orlando-park-to-park-tickets",
      "epic-universe-first-visit",
    ],
  },
  {
    slug: "universal-orlando-annual-pass-prices-epic-universe",
    title: "Universal Orlando Annual Passes with Epic Universe: prices, tiers and reservations",
    summary:
      "The December 2026 overhaul: Bronze, Silver, Gold and Platinum pricing for Florida and out-of-state guests, Epic Universe reservation rules, FlexPay changes, and when the Epic pass pays for itself.",
    category: "tickets",
    published: "2026-12-01",
    updated: "2026-12-31",
    takeaways: [
      "Universal renamed Seasonal, Power, Preferred and Premier to Bronze, Silver, Gold and Platinum, raised 2-Park and Volcano Bay pass prices, and added 3-Park and 4-Park options that include Epic Universe.",
      "Epic Universe pass visits start January 4, 2027 and require advance reservations on every tier, capped at two active reservations at a time.",
      "FlexPay is no longer offered for new out-of-state pass purchases; only Florida Residents can finance new passes monthly.",
      "At $120 to $250 extra on Bronze, Silver and Gold, visiting Epic Universe just twice in twelve months beats keeping a 2-Park pass and buying standalone Epic tickets.",
    ],
    live: "ticket-range",
    sections: [
      {
        heading: "What changed in December 2026",
        paragraphs: [
          "After excluding Epic Universe from annual passes through its opening period, Universal Orlando restructured its pass program in December 2026. Passholders are now called Pass Members with digital passes in the Universal Orlando app, and the four legacy tier names were retired in favour of a precious-metal hierarchy: Seasonal became Bronze, Power became Silver, Preferred became Gold, and Premier became Platinum.",
          "Every tier now comes in four park combinations: 2-Park (Universal Studios Florida and Islands of Adventure), 3-Park with Volcano Bay, 3-Park with Epic Universe, and 4-Park covering all four parks. There is no standalone Epic Universe annual pass.",
        ],
      },
      {
        heading: "New retail prices: non-Florida and Florida Resident",
        paragraphs: [
          "Base 2-Park and Volcano Bay passes rose across every tier ($25 to $60 for out-of-state buyers; $5 to $55 for Florida Residents). Adding Epic Universe costs an extra $150 to $370 for out-of-state buyers ($120 to $370 for Florida Residents) over the new 2-Park price. All figures below are pay-in-full adult prices before tax; you can model your own trip on the interactive [Annual Passes page](/annual-passes).",
        ],
        table: {
          caption: "Non-Florida Resident pay-in-full pass prices (before tax)",
          head: ["Tier (Former)", "2-Park (Old → New)", "3-Park w/ VB", "3-Park w/ Epic", "4-Park (All)"],
          rows: [
            ["Bronze (Seasonal)", "$424.99 → $449.99", "$509.99", "$599.99", "$659.99"],
            ["Silver (Power)", "$474.99 → $509.99", "$579.99", "$699.99", "$769.99"],
            ["Gold (Preferred)", "$629.99 → $669.99", "$739.99", "$919.99", "$989.99"],
            ["Platinum (Premier)", "$904.99 → $949.99", "$1,074.99", "$1,319.99", "$1,444.99"],
          ],
        },
        after: [
          "Florida Residents pay $120 less than out-of-state guests across Silver, Gold and Platinum (and $120 to $150 less on Bronze), and retain access to monthly FlexPay.",
        ],
      },
      {
        heading: "Florida Resident prices and the FlexPay cutoff",
        paragraphs: [
          "Florida Resident pay-in-full prices before tax are listed below. For new purchases, Universal ended FlexPay for out-of-state buyers—non-Florida guests buying a new pass must now pay in full at checkout. Florida Residents still have FlexPay (a down payment followed by 11 monthly payments, with 3-Park Epic monthly installments around $28.32 on Bronze, $36.50 on Silver, $50.35 on Gold and $75.52 on Platinum).",
        ],
        table: {
          caption: "Florida Resident pay-in-full pass prices (before tax)",
          head: ["Tier (Former)", "2-Park (Old → New)", "3-Park w/ VB", "3-Park w/ Epic", "4-Park (All)"],
          rows: [
            ["Bronze (Seasonal)", "$324.99 → $329.99", "$389.99", "$449.99", "$509.99"],
            ["Silver (Power)", "$374.99 → $389.99", "$459.99", "$579.99", "$649.99"],
            ["Gold (Preferred)", "$529.99 → $549.99", "$619.99", "$799.99", "$869.99"],
            ["Platinum (Premier)", "$789.99 → $829.99", "$954.99", "$1,199.99", "$1,324.99"],
          ],
        },
      },
      {
        heading: "Epic Universe reservations, blockouts and start dates",
        paragraphs: [
          "Unlike Universal Studios Florida and Islands of Adventure, walking up to Epic Universe with an annual pass requires an advance park reservation on every tier—including Platinum and Gold. Reservations are first-come, first-served from a limited pass-member pool, and Pass Members can hold at most two active Epic Universe reservations at a time. Once you scan in or cancel a reservation, that slot opens back up.",
          "The first eligible visit date for Pass Members at Epic Universe is January 4, 2027. December 2026 is not open to pass entry even if you upgrade earlier in the month.",
        ],
        bullets: [
          "Platinum: no blockout dates at included parks, though Epic reservations are still capacity-limited.",
          "Gold: no blockout dates at USF or IOA; select blockouts apply at Volcano Bay, and Epic visits require an open reservation.",
          "Silver: peak holiday and Spring Break blockouts apply across included parks.",
          "Bronze: extensive blockouts across all parks, including 2027 Epic Universe windows such as March 15–April 3, July 1–31, November 22–27, December 18–31 and major holiday weekends.",
        ],
      },
      {
        heading: "Tier perks that moved the needle",
        paragraphs: [
          "Core perks largely carried over under the new names, with one standout addition at the top of the lineup: Platinum Pass Members with an Epic-inclusive pass now get their daily after-4:00 PM Universal Express perk (one use per participating attraction) at Epic Universe as well as USF and IOA. That remains valid for regular daytime operations only, excluding Volcano Bay and separately ticketed events like Halloween Horror Nights.",
        ],
        bullets: [
          "Platinum: Express after 4:00 PM (including Epic on Epic passes), daily Early Park Admission, free Valet or Prime self-parking, 15% food and merchandise discount, and one complimentary select-night HHN ticket.",
          "Gold: free regular self-parking after the first visit (50% off Prime and Valet), select-day Early Park Admission, and 10% food and merchandise discounts.",
          "Silver: 50% off regular self-parking after the first visit.",
          "All four tiers: eligible for Annual Passholder (APH) hotel rates of up to 30% off select dates, tracked daily on the [hotel calendar](/hotels).",
        ],
      },
      {
        heading: "Upgrade windows, prorated credits and the expiration reset",
        paragraphs: [
          "Existing Pass Members were given phased upgrade access in December 2026—adjusted after heavy callback demand to Platinum on December 1, Gold on December 9 (pushed from Dec 6), Silver on December 19 (pushed from Dec 11), and Bronze on December 21 (pushed from Dec 13). New passes went on sale to the general public the same day, December 21. Between December 1, 2026 and January 31, 2027, Universal is offering a prorated upgrade credit based on what you originally paid for your existing pass and the unused months remaining (capped at 12 months).",
          "One important detail catches upgrading members off guard: upgrading is structured like purchasing a new 12-month pass and resets your expiration date to the date of upgrade rather than stacking extra months onto your old term. Paid-in-full Pass Members inside their renewal window can upgrade online; FlexPay members and anyone upgrading outside their renewal window must upgrade via Universal's scheduled phone callback system or at Guest Services inside the resort. Standard paid-in-full renewals within 30 days of expiration continue to receive a 20% renewal discount.",
        ],
      },
      {
        heading: "When the Epic-inclusive pass pays for itself",
        paragraphs: [
          "Compare the Epic add-on premium against RateCoaster's tracked one-day Epic Universe ticket prices in the table below. On Bronze ($150 extra non-FL / $120 FL), Silver ($190), and Gold ($250), buying two standalone Epic Universe days—even with a passholder single-day discount—already costs more than upgrading to the 3-Park Epic pass. Only Platinum's $370 Epic premium typically takes three Epic days (or two Epic afternoons where after-4:00 PM Express replaces standalone Epic Express) to break even.",
          "Use the [Annual Passes break-even calculator](/annual-passes) to combine your planned Epic days with tracked APH hotel savings before deciding between a 2-Park pass, a 3-Park Epic pass, or date-based tickets.",
        ],
      },
    ],
    faq: [
      {
        question: "When can Universal Orlando Annual Pass Members start visiting Epic Universe?",
        answer:
          "Epic Universe visits for Pass Members with a 3-Park or 4-Park Epic-inclusive pass begin January 4, 2027. Advance reservations are required and Pass Members can hold up to two active reservations at a time.",
      },
      {
        question: "What happened to Seasonal, Power, Preferred and Premier passes?",
        answer:
          "Universal renamed them in December 2026: Seasonal is now Bronze, Power is Silver, Preferred is Gold, and Premier is Platinum. Core perks largely carried over, with Platinum's after-4:00 PM Express now extending to Epic Universe on Epic-inclusive passes.",
      },
      {
        question: "Can out-of-state guests still use FlexPay for a new Universal Orlando Annual Pass?",
        answer:
          "No. Under the December 2026 terms, FlexPay monthly payments are restricted to Florida Residents for new pass purchases. Non-Florida residents buying a new pass must pay in full.",
      },
      {
        question: "Is there an Epic Universe-only Annual Pass?",
        answer:
          "No. Epic Universe pass access is only available as part of a 3-Park pass (USF, IOA and Epic Universe) or a 4-Park pass (adding Volcano Bay).",
      },
    ],
    related: [
      "universal-annual-pass-hotel-discount-math",
      "understanding-universal-ticket-pricing",
      "epic-universe-first-visit",
    ],
  },
  {
    slug: "universal-orlando-park-to-park-tickets",
    title: "Park-to-Park or one park per day: which Universal ticket to buy",
    summary:
      "What Park-to-Park adds, what the Hogwarts Express has to do with it, how Epic Universe fits in, and how to tell whether the upgrade is worth paying for.",
    category: "tickets",
    published: "2026-11-09",
    updated: "2026-12-11",
    takeaways: [
      "A one-park-per-day ticket still lets you visit every park on the ticket, one per day. Park-to-Park adds the ability to switch parks during a day.",
      "The Hogwarts Express between the two Wizarding World lands requires Park-to-Park, because it crosses from one park to the other.",
      "Park-to-Park matters most on short trips. Over four or five days, one park per day covers everything with time to spare.",
      "Universal Studios Florida and Islands of Adventure share an entrance plaza. Epic Universe is a bus ride away, so hopping to it costs real time.",
    ],
    live: "ticket-range",
    sections: [
      {
        heading: "What the two ticket types allow",
        paragraphs: [
          "Every Universal Orlando ticket is one of two kinds. A one-park-per-day ticket, which Universal also calls a base ticket, admits you to one park each day. You can choose a different park each day, and you can leave and re-enter the same park, but once you have entered one park you cannot enter another until tomorrow.",
          "A Park-to-Park ticket removes that limit. You can go to Islands of Adventure in the morning and Universal Studios Florida in the afternoon, or back and forth as often as you like. For 2026 and 2027 dates there are two-park and three-park versions, the latter adding Epic Universe.",
          "The upgrade is priced per ticket, not per day. On a one-day ticket it is a large jump, because a one-day Park-to-Park ticket is effectively admission to two parks. On a five-day ticket the same flexibility is a modest addition spread across the whole trip.",
        ],
      },
      {
        heading: "The Hogwarts Express question",
        paragraphs: [
          "For many families the decision comes down to one ride. The Hogwarts Express runs between King's Cross Station in Universal Studios Florida, beside Diagon Alley, and Hogsmeade Station in Islands of Adventure. It is a different experience in each direction, and it is a ride as well as transport.",
          "Because it carries you from one park into the other, you need a Park-to-Park ticket to board. Team members check tickets at the station. A base ticket lets you visit Diagon Alley on one day and Hogsmeade on another, and you will see both lands in full, but you will not ride the train.",
          "Whether that is worth the upgrade for every member of the party is a fair question. For a household of committed Harry Potter fans it is close to the point of the trip. For a mixed group it is one attraction among many.",
        ],
      },
      {
        heading: "When Park-to-Park earns its price",
        paragraphs: [
          "The upgrade pays for itself in time on short visits and in flexibility on any visit.",
        ],
        bullets: [
          "One or two days total. There is not enough time to give each park a full day, and hopping lets you take the best of both.",
          "Evening plans in a different park, such as a nighttime show at one after a day at the other.",
          "Weather. Florida afternoon storms close outdoor coasters. Being able to move to a park with more indoor rides rescues the day.",
          "Uneven interest. If part of the group wants one more ride on a coaster in the other park, they can go.",
          "Following the queues. With [live wait times](/waits) in hand, you can move to whichever park is quieter that afternoon.",
        ],
      },
      {
        heading: "When one park per day is enough",
        paragraphs: [
          "On a longer trip, the base ticket does everything most parties need. With four or five days, each park gets at least one full day and the best ones get two. Nobody has to cross the resort at four in the afternoon with tired children.",
          "It also suits a party with young children, for whom moving parks mid-day is more of a cost than a benefit, and a party on a tight budget, for whom the upgrade multiplied across four or five tickets is a meaningful sum that could cover a day of Express or a better hotel instead.",
          "If you buy base tickets and regret it, Universal has generally allowed tickets to be upgraded at guest services for the difference in price, so starting with the cheaper ticket is a low-risk choice. Confirm that when you buy.",
        ],
      },
      {
        heading: "How Epic Universe changes hopping",
        paragraphs: [
          "Universal Studios Florida and Islands of Adventure sit side by side and share the CityWalk entrance plaza. Walking from one gate to the other takes about ten minutes, and the Hogwarts Express connects them from the inside. Hopping between them is easy.",
          "Epic Universe is on a separate site a few miles south. Getting there from the original parks means a shuttle bus or a drive, and with waiting and security it can take half an hour or more each way. Hopping to or from Epic in the middle of a day is possible on a three-park Park-to-Park ticket, but it is not the casual stroll that hopping between the original two is.",
          "Epic Universe also rewards a full day. Its five worlds have enough in them that most first-time visitors do not finish in one visit. A reasonable plan on a three-park ticket is to give Epic whole days and keep the hopping for the original pair.",
        ],
      },
      {
        heading: "Reading the price difference on this site",
        paragraphs: [
          "The [ticket calendar](/tickets) lists each product RateCoaster tracks as its own calendar. To see what Park-to-Park costs on your dates, open the one-park product and the Park-to-Park product of the same length and compare the same start date. The box on this page shows the current low and high for each tracked one-day product.",
          "The difference is not the same every day. On peak dates both rise, and the gap between them can widen or narrow. As with everything else Universal sells, the date is part of the product.",
        ],
      },
    ],
    faq: [
      {
        question: "Do you need a Park-to-Park ticket to ride the Hogwarts Express?",
        answer:
          "Yes. The Hogwarts Express travels between Universal Studios Florida and Islands of Adventure, so a Park-to-Park ticket is required to board.",
      },
      {
        question: "Can you visit both parks without a Park-to-Park ticket?",
        answer:
          "Yes, on different days. A multi-day one-park-per-day ticket lets you choose a different park each day.",
      },
      {
        question: "Can you park hop to Epic Universe?",
        answer:
          "With a three-park Park-to-Park ticket for 2026 and 2027 dates, yes. Epic Universe is a shuttle or car journey from the other two parks, so allow time for the transfer.",
      },
    ],
    related: ["understanding-universal-ticket-pricing", "epic-universe-first-visit", "universal-trip-budget-checklist"],
  },
];
