import { type ReactNode } from 'react';

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-[rgb(var(--color-surface-2))] flex items-center justify-center text-[rgb(var(--color-text-subtle))] mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[rgb(var(--color-text))] mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-[rgb(var(--color-text-muted))] max-w-xs mb-4">{description}</p>
      )}
      {action}
    </div>
  );
}
