import photos from "@/lib/hotel-images.json";

// Overnight guest self-parking from each Loews property page, Dec 30, 2026.
const fees: Record<string, number> = {
  "royal-pacific": 36,
  "hard-rock-hotel": 36,
  "portofino-bay": 36,
  "sapphire-falls": 36,
  "helios-grand": 36,
  "stella-nova": 30,
  "terra-luna": 30,
  aventura: 30,
  "cabana-bay": 28,
  "endless-summer-dockside": 28,
  "endless-summer-surfside": 28,
};

export function Parking({ slug }: { slug: string }) {
  const fee = fees[slug];
  if (!fee) return null;
  return (
    <p className="tiny muted">
      Overnight self-parking · <b>${fee}</b> per vehicle plus tax. Extra adults and rollaways may cost more.{" "}
      <a
        href={photos[slug as keyof typeof photos].page.replace("/photos-videos", "")}
        target="_blank"
        rel="noreferrer noopener"
      >
        Loews fees ↗
      </a>{" "}
      · Dec 2026
    </p>
  );
}
