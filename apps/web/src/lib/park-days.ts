// Published ranges are incomplete and can change. Never infer eligibility
// from a missing blockout, particularly on concert and reservation dates.
export const official = "https://www.universalorlando.com/web/en/us";
export const hoursUrl = official + "/plan-your-visit/hours-information/park-hours";
export const blocksUrl = official + "/tickets-packages/annual-passes/blockout-dates";
export const events = [
  {
    start: "2027-01-22",
    end: "2027-01-23",
    label: "Rock the Universe · separate ticket",
    slug: "rock-the-universe",
  },
  {
    start: "2027-02-06",
    end: "2027-03-27",
    label: "Mardi Gras · concerts on select nights",
    slug: "mardi-gras",
  },
];

export function blockouts(park: string, date: string) {
  if (date < "2026-12-01" || date > "2027-12-31") return [];
  const between = (from: string, to: string) => date >= "2027-" + from && date <= "2027-" + to;
  const summer = between("07-01", "07-31");
  const spring = between("03-15", "04-03");
  const holiday = between("12-18", "12-31");
  if (park === "volcano-bay")
    return [
      ...(spring || summer ? ["Bronze"] : []),
      ...(between("06-05", "08-08") ? ["Silver before 4pm"] : []),
      ...(between("07-01", "08-08") ? ["Gold before 4pm"] : []),
    ];
  const epic = park === "epic-universe";
  if (epic && date < "2027-01-04") return ["All Epic passes"];
  const newYear = date >= "2026-12-19" && date <= "2027-01-03";
  const epicPeak = [
    ["01-16", "01-18"],
    ["02-13", "02-15"],
    ["05-29", "05-31"],
    ["09-04", "09-06"],
    ["10-09", "10-11"],
    ["11-22", "11-27"],
  ].some(([a, b]) => between(a!, b!));
  return [
    ...(summer || spring || newYear || (epic && (epicPeak || holiday)) ? ["Bronze"] : []),
    ...(newYear || between("03-15", "03-27") || (!epic && holiday) ? ["Silver"] : []),
  ];
}

export function agreement(pairs: { score: number; minutes: number }[]) {
  let same = 0;
  let total = 0;
  for (let i = 0; i < pairs.length; i++) {
    for (const right of pairs.slice(i + 1)) {
      const left = pairs[i]!;
      const direction = (left.score - right.score) * (left.minutes - right.minutes);
      if (!direction) continue;
      if (direction > 0) same++;
      total++;
    }
  }
  return total >= 10 ? Math.round((100 * same) / total) : null;
}
