import { ImageResponse } from "next/og";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { buildYearlyReview } from "@/lib/yearlyReview";

export async function GET() {
  const userId = await ownerUserId();
  if (!userId) return new Response("Not authenticated", { status: 401 });

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const stats = await habitStats(userId, today);
  const review = buildYearlyReview(stats, year);

  const streakUnit = review.longestStreak
    ? (review.longestStreak.value === 1 ? review.longestStreak.unit : `${review.longestStreak.unit}s`)
    : "no streak yet";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#fbf6ec",
          padding: "64px",
          fontFamily: "Arial",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "#5c5648", letterSpacing: 2, textTransform: "uppercase" }}>
          habit garden
        </div>
        <div style={{ display: "flex", fontSize: 88, color: "#2a2620", marginTop: 8 }}>{review.year}</div>

        <div style={{ display: "flex", gap: 64, marginTop: 56 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 72, color: "#4f6e39" }}>{review.totalDaysThisYear}</div>
            <div style={{ display: "flex", fontSize: 26, color: "#5c5648" }}>days logged</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 72, color: "#4f6e39" }}>
              {review.longestStreak ? review.longestStreak.value : 0}
            </div>
            <div style={{ display: "flex", fontSize: 26, color: "#5c5648" }}>{streakUnit}</div>
          </div>
        </div>

        {review.topHabit ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 56 }}>
            <div style={{ display: "flex", fontSize: 26, color: "#5c5648" }}>top habit</div>
            <div style={{ display: "flex", fontSize: 44, color: "#2a2620" }}>
              {review.topHabit.emoji} {review.topHabit.name}
            </div>
          </div>
        ) : null}
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
