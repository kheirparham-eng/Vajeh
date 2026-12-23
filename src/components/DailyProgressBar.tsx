import React from 'react';

interface DailyProgressBarProps {
  dueTodayCount: number;
  reviewedTodayCount: number;
  masteredCount: number;
  totalCount: number;
}

export const DailyProgressBar: React.FC<DailyProgressBarProps> = ({
  dueTodayCount,
  reviewedTodayCount,
  masteredCount,
  totalCount,
}) => {
  const dailyTotal = reviewedTodayCount + dueTodayCount;
  const dailyProgress =
    dailyTotal === 0
      ? totalCount > 0
        ? 100
        : 0
      : Math.min(100, Math.round((reviewedTodayCount / dailyTotal) * 100));

  const masteryRatio =
    totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;

  return (
    <section
      aria-label="Daily study progress"
      className="glass-panel rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-8 sm:gap-y-3">
        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-7 sm:gap-y-2">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
            <span
              className={`font-mono text-base sm:text-lg font-medium tabular-nums transition-colors duration-300 ${
                dueTodayCount > 0 ? 'text-[var(--sand)]' : 'text-[var(--sage)]'
              }`}
            >
              {dueTodayCount}
            </span>
            <span className="text-[11px] sm:text-xs text-[var(--ink-secondary)]">
              Due today
            </span>
          </div>

          <span
            className="hidden h-3.5 w-px bg-[var(--divider-strong)] sm:inline-block"
            aria-hidden="true"
          />

          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
            <span className="font-mono text-base sm:text-lg font-medium tabular-nums text-[var(--ink-display)]">
              {reviewedTodayCount}
            </span>
            <span className="text-[11px] sm:text-xs text-[var(--ink-secondary)]">
              Reviewed
            </span>
          </div>

          <span
            className="hidden h-3.5 w-px bg-[var(--divider-strong)] sm:inline-block"
            aria-hidden="true"
          />

          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
            <span className="font-mono text-base sm:text-lg font-medium tabular-nums text-[var(--sage)]">
              {masteredCount}
              <span className="text-xs text-[var(--ink-muted)] sm:hidden">
                /{totalCount}
              </span>
            </span>
            <span className="text-[11px] sm:text-xs text-[var(--ink-secondary)]">
              Mastered{' '}
              <span className="hidden sm:inline font-mono text-[var(--ink-muted)] tabular-nums">
                / {totalCount}
              </span>
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-baseline gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
          <span>
            Today{' '}
            <span className="font-mono text-[var(--ink-secondary)]">{dailyProgress}%</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Mastery{' '}
            <span className="font-mono text-[var(--sage)]">{masteryRatio}%</span>
          </span>
        </div>
      </div>

      <div
        className="mt-3 sm:mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--track-bg)]"
        role="progressbar"
        aria-valuenow={dailyProgress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Daily review completion"
      >
        <div
          className="relative h-full overflow-hidden rounded-full origin-left transition-transform duration-700 ease-out"
          style={{
            transform: `scaleX(${Math.max(dailyProgress / 100, dailyProgress > 0 ? 0.02 : 0)})`,
            background:
              'linear-gradient(90deg, var(--sage-fill) 0%, var(--sand-fill) 100%)',
          }}
        >
          {dailyProgress > 0 && (
            <span
              aria-hidden="true"
              className="animate-progress-sheen absolute inset-y-0 left-0 w-1/3"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.38) 50%, transparent 100%)',
              }}
            />
          )}
        </div>
      </div>
    </section>
  );
};
