import "server-only";

import { getDb } from "@/db/client";
import { statsSnapshot, type StatsSnapshot } from "@/db/schema";
import { getServerEnv } from "@/lib/env";
import { logServer } from "@/lib/logger";
import { fetchGithubStats, type GithubStats } from "@/lib/stats/github";

// Refresh at most once per minute during active traffic. This keeps the
// displayed snapshot near-live without making a GitHub request on every view.
const STALE_AFTER_MS = 60 * 1000;

export function isSnapshotStale(
  snapshot: Pick<StatsSnapshot, "fetchedAt"> | null,
  now = Date.now(),
) {
  if (!snapshot) return true;
  return now - snapshot.fetchedAt.getTime() > STALE_AFTER_MS;
}

export function isContributionHistoryIncomplete(
  snapshot: Pick<
    StatsSnapshot,
    "firstContributionAt" | "contributionDays"
  > | null,
) {
  if (!snapshot?.contributionDays.length) return true;
  if (!snapshot.firstContributionAt) return false;

  const earliestDay = snapshot.contributionDays.reduce(
    (earliest, day) => (day.date < earliest ? day.date : earliest),
    snapshot.contributionDays[0].date,
  );
  return earliestDay > snapshot.firstContributionAt.toISOString().slice(0, 10);
}

export function canFetchGithubStats() {
  const env = getServerEnv();
  return Boolean(env.GITHUB_STATS_USERNAME && env.GITHUB_STATS_TOKEN);
}

// The snapshot stays stale until a refresh commits, so every request arriving
// in that gap would otherwise start its own GitHub fetch. Sharing one promise
// collapses a burst into a single call. Per instance only — it does not
// coordinate across servers, which for a personal site is not worth a lock.
let inFlight: Promise<GithubStats | null> | null = null;

// Refresh failures are logged and swallowed: the strip is decoration on a
// personal site, and an unreachable GitHub must never take the homepage with
// it. Readers keep serving the previous snapshot until a later attempt lands.
export async function refreshStatsSnapshot() {
  const env = getServerEnv();
  if (!env.DATABASE_URL || !canFetchGithubStats()) return null;

  inFlight ??= runRefresh().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runRefresh(): Promise<GithubStats | null> {
  const env = getServerEnv();

  try {
    const stats = await fetchGithubStats(
      env.GITHUB_STATS_USERNAME!,
      env.GITHUB_STATS_TOKEN!,
    );
    const { diagnostics, ...snapshotStats } = stats;
    const values = { ...snapshotStats, fetchedAt: new Date() };

    await getDb()
      .insert(statsSnapshot)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: statsSnapshot.id, set: values });

    logServer("info", "stats.snapshot_refreshed", {
      contributions: stats.contributions,
      currentStreak: stats.currentStreak,
      longestStreak: stats.longestStreak,
      githubTokenHasReadUserScope: diagnostics.tokenHasReadUserScope,
      githubTokenOwnerMatchesUsername:
        diagnostics.tokenOwnerMatchesGithubUsername,
      githubContributionWindows: diagnostics.windows,
    });
    return stats;
  } catch (error) {
    logServer("error", "stats.snapshot_refresh_failed", {
      error: String(error),
    });
    return null;
  }
}
