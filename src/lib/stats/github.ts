import "server-only";

import {
  contributionWindows,
  mergeContributionDays,
  summarizeContributions,
  type ContributionCalendar,
} from "@/lib/stats/contributions";

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const REQUEST_TIMEOUT_MS = 10_000;

export type GithubStats = {
  contributions: number;
  currentStreak: number;
  currentStreakStart: Date | null;
  currentStreakEnd: Date | null;
  longestStreak: number;
  longestStreakStart: Date | null;
  longestStreakEnd: Date | null;
  firstContributionAt: Date | null;
  contributionDays: { date: string; count: number }[];
  diagnostics: {
    tokenHasReadUserScope: boolean | null;
    tokenOwnerMatchesGithubUsername: boolean | null;
    windows: {
      calendarTotal: number;
      restrictedContributionCount: number;
      hasRestrictedContributions: boolean;
    }[];
  };
};

type GithubContributionWindow = ContributionCalendar & {
  hasAnyRestrictedContributions: boolean;
  restrictedContributionsCount: number;
  contributionCalendar: ContributionCalendar["contributionCalendar"] & {
    totalContributions: number;
  };
};

async function graphql<T>(
  query: string,
  variables: Record<string, unknown>,
  token: string,
): Promise<T> {
  const response = await fetch(GITHUB_GRAPHQL_URL, {
    method: "POST",
    headers: {
      authorization: `bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`GitHub responded ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: T;
    errors?: { message: string }[];
  };

  if (payload.errors?.length) {
    throw new Error(payload.errors.map((item) => item.message).join("; "));
  }
  if (!payload.data) {
    throw new Error("GitHub returned no data");
  }
  return payload.data;
}

async function tokenHasReadUserScope(token: string): Promise<boolean | null> {
  try {
    const response = await fetch("https://api.github.com/", {
      headers: { authorization: `bearer ${token}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) return null;
    const scopesHeader = response.headers.get("x-oauth-scopes");
    if (scopesHeader === null) return null;

    const scopes = scopesHeader.split(",").map((scope) => scope.trim());
    return scopes.includes("read:user") || scopes.includes("user");
  } catch {
    // Scope headers are an optional diagnostic. A failure here must not block
    // an otherwise successful contribution refresh.
    return null;
  }
}

export async function fetchGithubStats(
  login: string,
  token: string,
  now = new Date(),
): Promise<GithubStats> {
  const [account, tokenScope] = await Promise.all([
    graphql<{
      viewer: { login: string } | null;
      user: { createdAt: string } | null;
    }>(
      `
        query ($login: String!) {
          viewer {
            login
          }
          user(login: $login) {
            createdAt
          }
        }
      `,
      { login },
      token,
    ),
    tokenHasReadUserScope(token),
  ]);

  if (!account.user) {
    throw new Error(`GitHub user "${login}" not found`);
  }

  // One request with an alias per year, rather than a round trip each.
  const selections = contributionWindows(new Date(account.user.createdAt), now)
    .map(
      (window, index) =>
        `w${index}: contributionsCollection(from: "${window.from.toISOString()}", to: "${window.to.toISOString()}") {
          hasAnyRestrictedContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks { contributionDays { date contributionCount } }
          }
        }`,
    )
    .join("\n");

  const calendars = await graphql<{
    user: Record<string, GithubContributionWindow>;
  }>(
    `query ($login: String!) {
      user(login: $login) {
        ${selections}
      }
    }`,
    { login },
    token,
  );

  const collections = Object.values(calendars.user);
  const days = mergeContributionDays(collections);

  return {
    ...summarizeContributions(days),
    contributionDays: days,
    diagnostics: {
      tokenHasReadUserScope: tokenScope,
      tokenOwnerMatchesGithubUsername: account.viewer
        ? account.viewer.login.toLowerCase() === login.toLowerCase()
        : null,
      windows: collections.map((collection) => ({
        calendarTotal: collection.contributionCalendar.totalContributions,
        restrictedContributionCount: collection.restrictedContributionsCount,
        hasRestrictedContributions: collection.hasAnyRestrictedContributions,
      })),
    },
  };
}
