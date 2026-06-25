import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

type AlertTone = 'info' | 'success' | 'warning' | 'danger';

interface AlertProps {
  title?: string;
  children: React.ReactNode;
  tone?: AlertTone;
  className?: string;
}

const toneClass: Record<AlertTone, string> = {
  info: 'border-[#19D3F3]/20 bg-[#19D3F3]/10 text-[#C8DCF0]',
  success: 'border-[#22D3A3]/20 bg-[#22D3A3]/10 text-[#C8DCF0]',
  warning: 'border-[#F59E0B]/20 bg-[#F59E0B]/10 text-[#C8DCF0]',
  danger: 'border-[#F87171]/25 bg-[#F87171]/10 text-[#F8B4B4]',
};

const iconColor: Record<AlertTone, string> = {
  info: '#19D3F3',
  success: '#22D3A3',
  warning: '#F59E0B',
  danger: '#F87171',
};

export const Alert: React.FC<AlertProps> = ({ title, children, tone = 'info', className = '' }) => {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;

  return (
    <div className={`flex gap-3 rounded-xl border px-4 py-3 text-[13px] ${toneClass[tone]} ${className}`}>
      <Icon size={16} strokeWidth={1.8} color={iconColor[tone]} className="mt-0.5 flex-shrink-0" />
      <div className="min-w-0">
        {title && <p className="mb-1 font-semibold text-[#EAF4FF]">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
};
