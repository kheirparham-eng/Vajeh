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
      className="glass-panel rounded-2xl px-5 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <div className="flex flex-wrap items-baseline gap-x-7 gap-y-2">
          <div className="flex items-baseline gap-2.5">
            <span
              className={`font-mono text-lg font-medium tabular-nums ${
                dueTodayCount > 0 ? 'text-[#D9C892]' : 'text-[#94AE9A]'
              }`}
            >
              {dueTodayCount}
            </span>
            <span className="text-xs text-[#A4ABA5]">Due today</span>
          </div>

          <span className="hidden h-3.5 w-px bg-white/10 sm:inline-block" aria-hidden="true" />

          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-lg font-medium tabular-nums text-[#E9ECE8]">
              {reviewedTodayCount}
            </span>
            <span className="text-xs text-[#A4ABA5]">Reviewed today</span>
          </div>

          <span className="hidden h-3.5 w-px bg-white/10 sm:inline-block" aria-hidden="true" />

          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-lg font-medium tabular-nums text-[#94AE9A]">
              {masteredCount}
            </span>
            <span className="text-xs text-[#A4ABA5]">
              Mastered{' '}
              <span className="font-mono text-[#737B75] tabular-nums">
                / {totalCount}
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-baseline gap-3 text-xs text-[#737B75] tabular-nums">
          <span>
            Today{' '}
            <span className="font-mono text-[#A4ABA5]">{dailyProgress}%</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Mastery{' '}
            <span className="font-mono text-[#94AE9A]">{masteryRatio}%</span>
          </span>
        </div>
      </div>

      <div
        className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]"
        role="progressbar"
        aria-valuenow={dailyProgress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Daily review completion"
      >
        <div
          className="h-full rounded-full transition-transform duration-500 ease-out origin-left"
          style={{
            transform: `scaleX(${Math.max(dailyProgress / 100, dailyProgress > 0 ? 0.02 : 0)})`,
            background:
              'linear-gradient(90deg, rgba(148, 174, 154, 0.92) 0%, rgba(217, 200, 146, 0.88) 100%)',
          }}
        />
      </div>
    </section>
  );
};
