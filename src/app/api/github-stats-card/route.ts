import "server-only";

import { eq } from "drizzle-orm";
import { after } from "next/server";
import { getDb } from "@/db/client";
import { statsSnapshot } from "@/db/schema";
import { logServer } from "@/lib/logger";
import {
  canFetchGithubStats,
  isContributionHistoryIncomplete,
  isSnapshotStale,
  refreshStatsSnapshot,
} from "@/lib/stats/snapshot";

export const dynamic = "force-dynamic";

function formatRange(start: Date | null, end: Date | null) {
  if (!start || !end) return "—";

  const format = (date: Date) =>
    new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(date);

  return start.toISOString().slice(0, 10) === end.toISOString().slice(0, 10)
    ? format(start)
    : `${format(start)} – ${format(end)}`;
}

function renderCard(snapshot: typeof statsSnapshot.$inferSelect | null) {
  const year = new Date().getUTCFullYear();
  const yearContributions = (snapshot?.contributionDays ?? [])
    .filter((day) => day.date.startsWith(`${year}-`))
    .reduce((total, day) => total + day.count, 0);
  const currentStreak = snapshot?.currentStreak ?? 0;
  const longestStreak = snapshot?.longestStreak ?? 0;
  const values = [
    {
      label: `${year} contributions`,
      value: yearContributions.toLocaleString("en-US"),
      range: "Calendar year",
    },
    {
      label: "Current streak",
      value: `${currentStreak} ${currentStreak === 1 ? "day" : "days"}`,
      range: formatRange(
        snapshot?.currentStreakStart ?? null,
        snapshot?.currentStreakEnd ?? null,
      ),
    },
    {
      label: "Longest streak",
      value: `${longestStreak} ${longestStreak === 1 ? "day" : "days"}`,
      range: formatRange(
        snapshot?.longestStreakStart ?? null,
        snapshot?.longestStreakEnd ?? null,
      ),
    },
  ];

  const cells = values
    .map(
      (item, index) => `
        <g transform="translate(${index * 216 + 24} 0)">
          <text x="0" y="67" fill="#7fff00" font-size="12">${item.label}</text>
          <text x="0" y="106" fill="#f0f6fc" font-size="26" font-weight="700">${item.value}</text>
          <text x="0" y="132" fill="#8b949e" font-size="12">${item.range}</text>
        </g>`,
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="672" height="160" viewBox="0 0 672 160" role="img" aria-labelledby="title description">
    <title id="title">GitHub contributions and streaks</title>
    <desc id="description">${yearContributions} contributions in ${year}, a current streak of ${currentStreak} days, and a longest streak of ${longestStreak} days.</desc>
    <rect x="0.5" y="0.5" width="671" height="159" rx="12" fill="#0d1117" stroke="#30363d"/>
    <text x="24" y="30" fill="#f0f6fc" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="700">Contribution stats</text>
    <g font-family="Arial, Helvetica, sans-serif">${cells}
      <path d="M240 48v88M456 48v88" stroke="#30363d"/>
    </g>
  </svg>`;
}

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return new Response(renderCard(null), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "image/svg+xml; charset=utf-8",
      },
    });
  }

  let snapshot: typeof statsSnapshot.$inferSelect | null = null;

  try {
    snapshot =
      (
        await getDb()
          .select()
          .from(statsSnapshot)
          .where(eq(statsSnapshot.id, 1))
          .limit(1)
      )[0] ?? null;
  } catch (error) {
    logServer("error", "query.stats_card_snapshot_failed", {
      error: String(error),
    });
  }

  if (
    canFetchGithubStats() &&
    (isSnapshotStale(snapshot) || isContributionHistoryIncomplete(snapshot))
  ) {
    after(refreshStatsSnapshot);
  }

  return new Response(renderCard(snapshot), {
    headers: {
      "Cache-Control": snapshot
        ? "public, s-maxage=60, stale-while-revalidate=60"
        : "no-store",
      "Content-Type": "image/svg+xml; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
