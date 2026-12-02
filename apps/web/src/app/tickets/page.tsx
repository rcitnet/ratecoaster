import { centsToDisplay, GuestCategory } from "@ratecoaster/shared";
import { getPublicClient, dayNumber, dayOfWeekLabel, formatLongDate, safe } from "@/lib/api";
import { WatchDateButton } from "@/components/WatchDateButton";
import { AdSlot } from "@/components/AdSlot";
import { BookButton } from "@/components/BookButton";
import { CompareButton } from "@/components/CompareButton";
import { PageIntro } from "@/components/PageIntro";

import { pageMetadata } from "@/lib/seo";
import { PageExplainer } from "@/components/PageExplainer";

export const metadata = pageMetadata({
  title: "Universal ticket prices by date",
  description:
    "Universal prices admission dynamically, so the same ticket costs noticeably more on a December Saturday than a September Tuesday. See every date priced side by side.",
  path: "/tickets",
});

export const revalidate = 300;

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; destination?: string; guest?: string }>;
}) {
  const params = await searchParams;
  const destination = params.destination ?? "universal-orlando";
  const guestCategory = GuestCategory.catch("adult").parse(params.guest);
  const client = getPublicClient(300);
  const products = await safe(client.listTicketProducts(destination), []);
  const selected = params.product ?? products[0]?.slug;
  const selectedProduct = products.find((p) => p.slug === selected);
  const calendar = selected
    ? await safe(client.ticketCalendar({ productSlug: selected, guestCategory }), [])
    : [];

  const calendarDays = calendar.map((day) => ({
    ...day,
    displayCents:
      (selectedProduct?.days ?? 1) > 1
        ? (day.totalCents ?? day.priceCents)
        : day.priceCents,
  }));
  const priced = calendarDays.filter(
    (day): day is typeof day & { displayCents: number } =>
      day.available && day.displayCents !== null
  );
  const cheapest = [...priced].sort((a, b) => a.displayCents - b.displayCents)[0];
  const dearest = [...priced].sort((a, b) => b.displayCents - a.displayCents)[0];
  const swing = cheapest && dearest ? dearest.displayCents - cheapest.displayCents : 0;

  return (
    <main className="section page-refresh calendar-refresh">
      <PageIntro eyebrow="Choose your park days" title="More fun. Better dates." action={{ href: "/plan", label: "Add tickets to your trip plan" }}>
      <p className="lede" style={{ marginTop: 12 }}>
        Universal prices admission by date — the same ticket costs noticeably more on a December
        Saturday than a September Tuesday. Green days are the cheapest.
      </p>
      </PageIntro>

      <div className="notice" style={{ marginBottom: 20 }}>
        <b>Comparing Annual Passes with Epic Universe?</b> Universal renamed its four tiers to
        Bronze, Silver, Gold and Platinum and added 3-Park and 4-Park Epic Universe passes (visits
        from Jan 4, 2027).{" "}
        <a href="/annual-passes" style={{ fontWeight: 700, textDecoration: "underline" }}>
          Compare all Annual Pass prices &amp; break-even math →
        </a>
      </div>

      <div className="refresh-section-head"><div><h2>Find your ticket.</h2><p>Select a park ticket and guest age to compare the calendar.</p></div></div>

      <div className="chips">
        {products.map((p) => (
          <a key={p.slug} href={`/tickets?destination=${destination}&product=${p.slug}&guest=${guestCategory}`}
             className={`chip ${selected === p.slug ? "on" : ""}`}>
            {p.name}
          </a>
        ))}
      </div>

      <div className="chips" style={{ marginTop: 0 }} aria-label="Guest age">
        {(["adult", "child"] as const).map((category) => (
          <a
            key={category}
            href={`/tickets?destination=${destination}&product=${selected ?? ""}&guest=${category}`}
            className={`chip ${guestCategory === category ? "on" : ""}`}
            aria-pressed={guestCategory === category}
          >
            {category === "adult" ? "Adult" : "Child"}
          </a>
        ))}
      </div>

      {selectedProduct?.bookingUrl ? (
        <BookButton
          url={selectedProduct.bookingUrl}
          merchant={selectedProduct.bookingMerchant}
          size="lg"
        />
      ) : null}

      {calendar.length === 0 ? (
        <div className="notice">
          <b>Ticket price tracking isn&apos;t live yet.</b> When it is, you&apos;ll see every date
          priced side by side so you can spot the cheap days at a glance.
        </div>
      ) : (
        <>
          {cheapest ? (
            <div className="grid grid-3" style={{ margin: "24px 0 28px" }}>
              <div className="card" style={{ background: "var(--teal-tint)", borderColor: "transparent" }}>
                <div className="tiny" style={{ fontWeight: 700, color: "#077368" }}>CHEAPEST DAY</div>
                <div className="cal-price" style={{ fontSize: 32, color: "#077368" }}>
                  {centsToDisplay(cheapest.displayCents)}
                </div>
                <div className="tiny muted">{formatLongDate(cheapest.validDate)}</div>
                {/* The moment of highest intent on this page: they have just
                    found the cheap date. A CTA 400px further up is a CTA they
                    have to go back for. */}
                {selectedProduct?.bookingUrl ? (
                  <BookButton
                    url={selectedProduct.bookingUrl}
                    merchant={selectedProduct.bookingMerchant}
                  />
                ) : (
                  <CompareButton
                    linkKey={
                      destination === "universal-hollywood"
                        ? "tickets-hollywood"
                        : "tickets-orlando"
                    }
                  />
                )}
                {/* Defaults to the cheapest date, which is the one they are
                    looking at when the thought "tell me if this drops" occurs. */}
                {selectedProduct ? (
                  <WatchDateButton
                    kind="ticket"
                    productId={selectedProduct.id}
                    productName={selectedProduct.name}
                    destination={destination}
                    returnTo={`/tickets?destination=${destination}&product=${selected ?? ""}`}
                    defaultDate={cheapest.validDate}
                  />
                ) : null}
              </div>
              <div className="card" style={{ background: "var(--coral-tint)", borderColor: "transparent" }}>
                <div className="tiny" style={{ fontWeight: 700, color: "#b03514" }}>PEAK DAY</div>
                <div className="cal-price" style={{ fontSize: 32, color: "#b03514" }}>
                  {centsToDisplay(dearest?.displayCents)}
                </div>
                <div className="tiny muted">{dearest ? formatLongDate(dearest.validDate) : ""}</div>
              </div>
              <div className="card" style={{ background: "var(--blue-tint)", borderColor: "transparent" }}>
                <div className="tiny" style={{ fontWeight: 700, color: "var(--blue-dark)" }}>
                  PICKING WELL SAVES
                </div>
                <div className="cal-price" style={{ fontSize: 32, color: "var(--blue-dark)" }}>
                  {centsToDisplay(swing)}
                </div>
                <div className="tiny muted">per ticket, same product</div>
              </div>
            </div>
          ) : null}

          <div className="refresh-section-head calendar-section-head"><div><p className="refresh-eyebrow">Your dates, at a glance</p><h2>Ticket prices by date</h2></div><span className="calendar-key"><i /> Lower priced <i className="calendar-key-high" /> Higher priced</span></div>
          <div className="cal" aria-label="Ticket prices by date">
            {calendarDays.map((day) => (
              <div key={day.validDate}
                   className={`cal-day ${day.band === "low" ? "cal-low" : day.band === "high" ? "cal-high" : ""} ${day.isWindowLow ? "cal-best" : ""}`}>
                <div className="cal-dow">{dayOfWeekLabel(day.validDate)}</div>
                <div className="tiny muted">{dayNumber(day.validDate)}</div>
                <div className="cal-price">
                  {day.available ? centsToDisplay(day.displayCents) : "Sold out"}
                </div>
                {day.available && (selectedProduct?.days ?? 1) > 1 ? (
                  <div className="tiny muted">{centsToDisplay(day.priceCents)} / day</div>
                ) : null}
                {day.isWindowLow ? (
                  <span className="badge badge-hot" style={{ marginTop: 6 }}>Best</span>
                ) : null}
              </div>
            ))}
          </div>
        </>
      )}

      <AdSlot
        placement="tickets-after-calendar"
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_TICKETS}
      />

      <PageExplainer page="tickets" />
    </main>
  );
}
