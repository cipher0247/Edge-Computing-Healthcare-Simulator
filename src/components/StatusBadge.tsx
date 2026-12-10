import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MinusCircle,
} from 'lucide-react';

export type StatusTone = 'neutral' | 'green' | 'amber' | 'orange' | 'red';

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  size?: 'sm' | 'md';
}

const TONE_STYLES: Record<StatusTone, string> = {
  neutral: 'bg-slate-800/80 text-slate-200 border-slate-700',
  green: 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60',
  amber: 'bg-amber-950/70 text-amber-300 border-amber-700/60',
  orange: 'bg-orange-950/75 text-orange-300 border-orange-700/60',
  red: 'bg-red-950/80 text-red-300 border-red-700/70',
};

export function StatusBadge({ label, tone, size = 'md' }: StatusBadgeProps) {
  const Icon =
    tone === 'green'
      ? CheckCircle2
      : tone === 'amber' || tone === 'orange'
        ? AlertTriangle
        : tone === 'red'
          ? AlertOctagon
          : label === 'WARMING_UP'
            ? Clock
            : MinusCircle;

  const sizeClass =
    size === 'sm'
      ? 'px-2.5 py-1 text-xs gap-1.5'
      : 'px-3.5 py-1.5 text-xs sm:text-sm gap-2';

  return (
    <span
      role="status"
      className={`inline-flex items-center font-mono font-semibold tracking-wide rounded-lg border whitespace-nowrap shrink-0 ${sizeClass} ${TONE_STYLES[tone]}`}
    >
      <Icon className={size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
