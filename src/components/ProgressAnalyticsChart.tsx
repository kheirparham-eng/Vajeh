import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { addDaysToLocalDate, getLocalDateString } from '../lib/sm2';
import type { DailyHistoryPoint } from '../types/vocab';

interface ProgressAnalyticsChartProps {
  history: DailyHistoryPoint[];
  reviewedTodayCount: number;
  masteredCount: number;
}

type RangeDays = 7 | 14 | 30;

interface ChartDatum {
  date: string;
  shortLabel: string;
  fullLabel: string;
  reviewed: number;
  mastered: number;
}

function formatAxisDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatTooltipDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: ChartDatum;
  }>;
}

const AnalyticsTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="modal-surface rounded-xl px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-medium text-[var(--ink-display)]">{datum.fullLabel}</p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-xs"
              style={{ backgroundColor: 'var(--sand-fill)' }}
            />
            Reviews
          </span>
          <span className="font-mono font-medium text-[var(--sand)]">
            {datum.reviewed}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--sage-fill)' }}
            />
            Mastered
          </span>
          <span className="font-mono font-medium text-[var(--sage)]">
            {datum.mastered}
          </span>
        </div>
      </div>
    </div>
  );
};

export const ProgressAnalyticsChart: React.FC<ProgressAnalyticsChartProps> = ({
  history,
  reviewedTodayCount,
  masteredCount,
}) => {
  const [range, setRange] = useState<RangeDays>(14);
  const todayStr = getLocalDateString();

  const chartData = useMemo<ChartDatum[]>(() => {
    const byDate = new Map<string, DailyHistoryPoint>();
    for (const point of history) {
      byDate.set(point.date, point);
    }

    // Seed baseline mastered count from any recorded point prior to the window
    const windowStart = addDaysToLocalDate(todayStr, -(range - 1));
    let lastKnownMastered = 0;
    for (const point of history) {
      if (point.date < windowStart) {
        lastKnownMastered = point.mastered;
      }
    }

    const rows: ChartDatum[] = [];
    for (let offset = range - 1; offset >= 0; offset--) {
      const dateStr = addDaysToLocalDate(todayStr, -offset);
      const isToday = offset === 0;
      const recorded = byDate.get(dateStr);

      if (isToday) {
        lastKnownMastered = masteredCount;
      } else if (recorded) {
        lastKnownMastered = recorded.mastered;
      }

      rows.push({
        date: dateStr,
        shortLabel: isToday ? 'Today' : formatAxisDate(dateStr),
        fullLabel: isToday ? `Today · ${formatAxisDate(dateStr)}` : formatTooltipDate(dateStr),
        reviewed: isToday ? reviewedTodayCount : recorded?.reviewed ?? 0,
        mastered: isToday ? masteredCount : lastKnownMastered,
      });
    }

    return rows;
  }, [history, range, todayStr, reviewedTodayCount, masteredCount]);

  const summary = useMemo(() => {
    const totalReviews = chartData.reduce((acc, d) => acc + d.reviewed, 0);
    const activeDays = chartData.filter((d) => d.reviewed > 0).length;
    const avgReviews =
      range > 0 ? Math.round((totalReviews / range) * 10) / 10 : 0;
    const startMastered = chartData[0]?.mastered ?? 0;
    const masteredDelta = masteredCount - startMastered;

    return {
      totalReviews,
      activeDays,
      avgReviews,
      masteredDelta,
    };
  }, [chartData, range, masteredCount]);

  const maxReviews = Math.max(4, ...chartData.map((d) => d.reviewed));
  const maxMastered = Math.max(4, ...chartData.map((d) => d.mastered));

  return (
    <section
      aria-label="Review history and mastery progress analytics"
      className="glass-panel rounded-2xl p-5 sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-medium tracking-tight text-[var(--ink-display)]">
            Review & Mastery Progress
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[var(--ink-secondary)]">
            Daily flashcard reviews paired with cumulative words mastered over time.
          </p>
        </div>

        {/* Timeframe Selector */}
        <div
          role="group"
          aria-label="Analytics time range"
          className="grid grid-cols-3 sm:inline-flex items-center gap-0.5 rounded-xl border border-[var(--divider)] bg-[var(--subtle-bg)] p-1 shrink-0"
        >
          {([7, 14, 30] as RangeDays[]).map((days) => {
            const active = range === days;
            return (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                className={`btn-tactile min-h-[36px] sm:min-h-[30px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap ${
                  active
                    ? 'bg-[var(--sage-soft)] text-[var(--sage-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {days}d
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Summary Metrics Strip */}
      <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-[var(--divider)] py-4 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-8 text-xs text-[var(--ink-secondary)] tabular-nums">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-base font-medium text-[var(--sand)]">
            {summary.totalReviews}
          </span>
          <span>reviews ({range}d)</span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono text-base font-medium text-[var(--ink-display)]">
            {summary.avgReviews}
          </span>
          <span>daily avg</span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono text-base font-medium text-[var(--ink-display)]">
            {summary.activeDays}
            <span className="text-xs text-[var(--ink-muted)]">/{range}</span>
          </span>
          <span>active days</span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono text-base font-medium text-[var(--sage)]">
            {masteredCount}
          </span>
          <span>
            mastered
            {summary.masteredDelta > 0 && (
              <span className="ml-1 font-mono text-[var(--sage)]">
                (+{summary.masteredDelta})
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Recharts Composed Chart */}
      <div className="mt-6 h-[240px] sm:h-[270px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 10, right: 6, left: -18, bottom: 2 }}
          >
            <defs>
              <linearGradient id="masterySageGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--sage-fill)" stopOpacity={0.34} />
                <stop offset="100%" stopColor="var(--sage-fill)" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 4"
              vertical={false}
              stroke="var(--divider)"
            />

            <XAxis
              dataKey="shortLabel"
              axisLine={false}
              tickLine={false}
              minTickGap={range === 30 ? 28 : 14}
              tick={{
                fill: 'var(--ink-muted)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
              }}
              dy={8}
            />

            <YAxis
              yAxisId="reviews"
              allowDecimals={false}
              domain={[0, Math.ceil(maxReviews * 1.15)]}
              axisLine={false}
              tickLine={false}
              width={38}
              tick={{
                fill: 'var(--ink-muted)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
              }}
            />

            <YAxis
              yAxisId="mastered"
              orientation="right"
              allowDecimals={false}
              domain={[0, Math.ceil(maxMastered * 1.2)]}
              axisLine={false}
              tickLine={false}
              width={32}
              tick={{
                fill: 'var(--sage)',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
              }}
            />

            <Tooltip
              content={<AnalyticsTooltip />}
              cursor={{
                fill: 'var(--subtle-bg)',
                radius: 8,
              }}
            />

            <Bar
              yAxisId="reviews"
              dataKey="reviewed"
              name="Reviews"
              fill="var(--sand-fill)"
              fillOpacity={0.62}
              radius={[6, 6, 0, 0]}
              maxBarSize={range === 30 ? 14 : range === 14 ? 22 : 34}
              animationDuration={450}
            />

            <Area
              yAxisId="mastered"
              type="monotone"
              dataKey="mastered"
              name="Mastered"
              stroke="var(--sage-fill)"
              strokeWidth={2.25}
              fill="url(#masterySageGradient)"
              dot={range <= 14 ? { r: 2.5, fill: 'var(--sage-fill)', strokeWidth: 0 } : false}
              activeDot={{
                r: 4.5,
                fill: 'var(--sage-fill)',
                stroke: 'var(--modal-bg)',
                strokeWidth: 2,
              }}
              animationDuration={550}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Quiet Chart Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: 'var(--sand-fill)', opacity: 0.75 }}
            />
            <span>Daily reviews (left axis)</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--sage-fill)' }}
            />
            <span>Total mastered (right axis)</span>
          </span>
        </div>
        <span>Updated live after each review</span>
      </div>
    </section>
  );
};
