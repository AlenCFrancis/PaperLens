import React from 'react';

type BadgeTone = 'default' | 'success' | 'warning' | 'danger' | 'muted' | 'info';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: React.ReactNode;
}

const tones: Record<BadgeTone, string> = {
  default: 'border-white/10 bg-white/5 text-[#C8DCF0]',
  success: 'border-[#22D3A3]/25 bg-[#22D3A3]/10 text-[#22D3A3]',
  warning: 'border-[#F59E0B]/25 bg-[#F59E0B]/10 text-[#F59E0B]',
  danger: 'border-[#F87171]/25 bg-[#F87171]/10 text-[#F87171]',
  muted: 'border-white/10 bg-white/5 text-[#94A7BD]',
  info: 'border-[#19D3F3]/25 bg-[#19D3F3]/10 text-[#19D3F3]',
};

export const Badge: React.FC<BadgeProps> = ({ tone = 'default', className = '', children, ...props }) => (
  <span
    className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${tones[tone]} ${className}`}
    {...props}
  >
    {children}
  </span>
);

export const statusTone = (status: string): BadgeTone => {
  switch (status) {
    case 'indexed':
    case 'processed':
      return 'success';
    case 'uploaded':
    case 'processing':
    case 'indexing':
      return 'warning';
    case 'failed':
      return 'danger';
    default:
      return 'muted';
  }
};
