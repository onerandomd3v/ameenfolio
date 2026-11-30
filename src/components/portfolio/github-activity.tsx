"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { StatsSnapshot } from "@/db/schema";
type ActivityDay = { date: string; count: number };

const WEEK_COUNT = 53;
const DAY_COUNT = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const CELL_SIZE = 10;
const CELL_GAP = 3;
const CHART_WIDTH = WEEK_COUNT * (CELL_SIZE + CELL_GAP) - CELL_GAP;
const CHART_HEIGHT = 108;
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const activityLevels = [
  "fill-[#ebedf0] dark:fill-[#161b22]",
  "fill-[#9be9a8] dark:fill-[#0e4429]",
  "fill-[#40c463] dark:fill-[#006d32]",
  "fill-[#30a14e] dark:fill-[#26a641]",
  "fill-[#216e39] dark:fill-[#39d353]",
] as const;
const EMPTY_DAYS: ActivityDay[] = [];

function dateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

function addDays(value: Date, amount: number) {
  return new Date(value.getTime() + amount * DAY_MS);
}

function formatMonth(value: Date) {
  return MONTH_LABELS[value.getUTCMonth()];
}

function contributionLevel(count: number, maximum: number) {
  if (count === 0) return activityLevels[0];
  const ratio = count / Math.max(maximum, 1);
  if (ratio <= 0.25) return activityLevels[1];
  if (ratio <= 0.5) return activityLevels[2];
  if (ratio <= 0.75) return activityLevels[3];
  return activityLevels[4];
}

function buildWeeks(year: number, days: ActivityDay[]) {
  const start = new Date(Date.UTC(year, 0, 1, 12));
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  const end = new Date(Date.UTC(year, 11, 31, 12));
  end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()));
  const counts = new Map(days.map((day) => [day.date, day.count]));

  const weekCount = Math.ceil(
    (end.getTime() - start.getTime() + DAY_MS) / (7 * DAY_MS),
  );
  return Array.from({ length: weekCount }, (_, weekIndex) =>
    Array.from({ length: DAY_COUNT }, (_, dayIndex) => {
      const date = addDays(start, weekIndex * DAY_COUNT + dayIndex);
      const key = dateKey(date);
      return {
        date,
        key,
        count: date.getUTCFullYear() !== year ? null : (counts.get(key) ?? 0),
      };
    }),
  );
}

function monthLabels(weeks: ReturnType<typeof buildWeeks>, year: number) {
  return weeks.flatMap((week, index) => {
    const firstOfMonth = week.find(
      (day) =>
        day.date.getUTCFullYear() === year && day.date.getUTCDate() === 1,
    );

    return firstOfMonth
      ? [{ index, label: formatMonth(firstOfMonth.date) }]
      : [];
  });
}

export function GithubActivity({
  snapshot,
}: {
  snapshot: StatsSnapshot | null;
}) {
  const days = snapshot?.contributionDays ?? EMPTY_DAYS;
  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    const available = new Set(days.map((day) => Number(day.date.slice(0, 4))));
    available.add(currentYear);
    return [...available].sort((a, b) => b - a);
  }, [currentYear, days]);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const yearDays = days.filter((day) =>
    day.date.startsWith(`${selectedYear}-`),
  );
  const weeks = buildWeeks(selectedYear, yearDays);
  const maximum = Math.max(0, ...yearDays.map((day) => day.count));
  const contributionTotal = yearDays.reduce(
    (total, day) => total + day.count,
    0,
  );
  const period = String(selectedYear);
  const months = monthLabels(weeks, selectedYear);
  const accessibleSummary = days.length
    ? `${contributionTotal.toLocaleString("en-US")} GitHub contributions in ${period}`
    : "GitHub contribution activity is loading";

  return (
    <div>
      <header className="flex items-center justify-between gap-3">
        <h2
          id="projects-heading"
          className="text-[22px] font-medium tracking-[-0.035em] text-foreground"
        >
          Recent Projects
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`GitHub activity year: ${selectedYear}`}
              className="inline-flex shrink-0 items-center gap-1 bg-transparent p-0 text-[13px] font-normal text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {selectedYear}
              <ChevronDown aria-hidden="true" className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={6}
            className="min-w-16 rounded-md border-border/60 bg-popover/95 p-1 shadow-md backdrop-blur-sm"
          >
            {years.map((year) => (
              <DropdownMenuItem
                key={year}
                onSelect={() => setSelectedYear(year)}
                className={`justify-center px-2 py-1 text-[13px] ${
                  year === selectedYear
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {year}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div className="mt-5">
        <div className="mb-2 sm:hidden" aria-hidden="true">
          <svg
            style={{ direction: "ltr" }}
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            width="100%"
            height={64}
            preserveAspectRatio="none"
            className="block h-auto w-full"
          >
            {weeks.flatMap((week, weekIndex) =>
              week.map((day, dayIndex) => (
                <rect
                  key={day.key}
                  x={weekIndex * (CELL_SIZE + CELL_GAP)}
                  y={18 + dayIndex * (CELL_SIZE + CELL_GAP)}
                  width={CELL_SIZE}
                  height={CELL_SIZE}
                  rx="2"
                  className={
                    day.count === null
                      ? activityLevels[0]
                      : contributionLevel(day.count, maximum)
                  }
                />
              )),
            )}
          </svg>
        </div>
        <p className="mb-1 text-[10px] text-muted-foreground sm:hidden">
          Scroll to inspect dates
        </p>
        <div
          dir="rtl"
          tabIndex={0}
          role="region"
          aria-label="GitHub contribution activity. Scroll horizontally to inspect dates."
          className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <svg
            style={{ direction: "ltr" }}
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            width={CHART_WIDTH}
            height={CHART_HEIGHT}
            className="block h-auto"
            role="img"
            aria-label={accessibleSummary}
          >
            <title>Contribution Graph</title>
            {months.map((month) => (
              <text
                key={month.index}
                x={Math.min(month.index * (CELL_SIZE + CELL_GAP), CHART_WIDTH)}
                y="10"
                textAnchor={
                  month.index * (CELL_SIZE + CELL_GAP) > CHART_WIDTH - 24
                    ? "end"
                    : "start"
                }
                className="fill-foreground font-mono text-[9px]"
              >
                {month.label}
              </text>
            ))}
            {weeks.flatMap((week, weekIndex) =>
              week.map((day, dayIndex) => (
                <rect
                  key={day.key}
                  x={weekIndex * (CELL_SIZE + CELL_GAP)}
                  y={18 + dayIndex * (CELL_SIZE + CELL_GAP)}
                  width={CELL_SIZE}
                  height={CELL_SIZE}
                  rx="2"
                  className={
                    day.count === null
                      ? activityLevels[0]
                      : contributionLevel(day.count, maximum)
                  }
                >
                  {day.count === null ? null : (
                    <title>{`${day.key}: ${day.count} ${day.count === 1 ? "contribution" : "contributions"}`}</title>
                  )}
                </rect>
              )),
            )}
          </svg>
        </div>

        <div className="mt-3 flex items-center justify-between gap-4 text-[11px] text-muted-foreground">
          <p>
            {days.length
              ? `${contributionTotal.toLocaleString("en-US")} contributions in ${period}`
              : "GitHub activity will appear after the next sync."}
          </p>
          <div
            className="flex shrink-0 items-center gap-1.5"
            aria-hidden="true"
          >
            <span>Less</span>
            {activityLevels.map((level) => (
              <svg key={level} viewBox="0 0 10 10" className="size-2.5">
                <rect width="10" height="10" rx="2" className={level} />
              </svg>
            ))}
            <span>More</span>
          </div>
        </div>
      </div>
    </div>
  );
}
