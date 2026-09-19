import { type ReactNode } from 'react';

type ProgressProps = {
  value: number;
  max?: number;
  color?: string;
  trackColor?: string;
  height?: string;
  children?: ReactNode;
};

export function Progress({
  value,
  max = 100,
  color = 'bg-sky-500',
  trackColor = 'bg-[rgb(var(--color-surface-2))]',
  height = 'h-2',
  children,
}: ProgressProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className="w-full">
      <div className={`w-full ${height} ${trackColor} rounded-full overflow-hidden`}>
        <div
          className={`${height} ${color} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {children}
    </div>
  );
}
