import {
  earlyAdmission,
  formatParkHours,
  formatParkTime,
  parkClosureOn,
  type CrowdCalendarResponse,
} from "@ratecoaster/shared";
import { agreement, blockouts, blocksUrl, events, hoursUrl, official } from "@/lib/park-days";
import { dayNumber, dayOfWeekLabel } from "@/lib/api";

export function ParkDays({
  dates,
  park,
  data,
  today,
}: {
  dates: string[];
  park: string;
  data: CrowdCalendarResponse | null;
  today: string;
}) {
  const zone = "America/New_York";
  const paired = (data?.actuals ?? []).flatMap((a) => {
    const day = data?.days.find((d) => d.date === a.date && d.archived && !d.reconstructed);
    return day && a.samples >= 30 ? [{ ...a, score: day.score }] : [];
  });
  const pct = agreement(paired);
  return (
    <section className="rc-panel" id="hours">
      <h2>Park hours, events &amp; pass blockouts</h2>
      <p>
        Eastern time ·{" "}
        <a href={hoursUrl} target="_blank" rel="noreferrer noopener">
          Universal park hours &amp; closures
        </a>{" "}
        ·{" "}
        <a href={official + "/early-park-admission"} target="_blank" rel="noreferrer noopener">
          Early admission
        </a>{" "}
        ·{" "}
        <a href={blocksUrl} target="_blank" rel="noreferrer noopener">
          Official blockout calendar
        </a>
      </p>
      <p className="tiny muted">
        Hours from ThemeParks.wiki. A dash means unconfirmed. Early entry varies by date, attraction and
        eligibility. Pass blockout flags reflect Universal&apos;s published December 2026 pass calendar
        windows and are partial—a blank date does not guarantee entry. Bronze excludes Studios concert
        dates, and Epic Universe visits require advance reservations.
      </p>
      {park === "universal-studios-florida" &&
        events.map((event) => (
          <p key={event.slug}>
            <a
              href={official + "/things-to-do/events/" + event.slug}
              target="_blank"
              rel="noreferrer noopener"
            >
              {event.label}
            </a>{" "}
            · {event.start} – {event.end}
          </p>
        ))}
      <div className="table-wrap rc-schedule">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Public hours</th>
              <th>Early entry</th>
              <th>Events / restrictions</th>
              <th>Score / observed wait</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((date) => {
              const schedule = data?.schedule?.filter((s) => s.date === date);
              const hours = schedule?.find((s) => s.kind === "OPERATING");
              const early = earlyAdmission(schedule ?? []);
              const event = schedule?.find((s) => s.kind === "TICKETED_EVENT");
              const seasonal =
                park === "universal-studios-florida" &&
                events.find((e) => date >= e.start && date <= e.end);
              const blocked = blockouts(park, date);
              const actual = data?.actuals?.find((a) => a.date === date);
              const day = data?.days.find((d) => d.date === date);
              const closed = parkClosureOn(park, date);
              return (
                <tr key={date} id={"day-" + date}>
                  <td>
                    {dayOfWeekLabel(date)} {dayNumber(date)}
                  </td>
                  <td>{closed ? "Closed" : (formatParkHours(hours, zone) ?? "—")}</td>
                  <td>{!closed && early ? formatParkTime(early, zone) : "—"}</td>
                  <td>
                    {seasonal && <div>{seasonal.label}</div>}
                    {event && <div>Ticketed event {formatParkHours(event, zone)}</div>}
                    {blocked.length > 0 && <b>Blocked · {blocked.join(", ")}</b>}
                    {!blocked.length && !event && !seasonal && "—"}
                  </td>
                  <td>
                    {day ? day.score + "/10" : "—"}
                    {date < today &&
                      (actual ? " · " + actual.minutes + " min (" + actual.samples + ")" : " · —")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {dates[0]! < today && (
        <p>
          <b>Historical check · </b>
          {pct === null
            ? "Too few comparable days for a reliable comparison."
            : "Higher demand scores matched longer waits in " +
              pct +
              "% of non-tied day pairs across " +
              paired.length +
              " days."}{" "}
          Uses saved scores and average posted operating ride waits, with at least 30 readings per day.
          Reconstructed scores are excluded. This measures agreement with waits, not attendance.
        </p>
      )}
    </section>
  );
}
