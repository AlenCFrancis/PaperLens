import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'danger' | 'info';

export interface ToastMessage {
  id: number;
  title: string;
  message?: string;
  tone?: ToastTone;
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

const toneStyles: Record<ToastTone, { border: string; icon: string; Icon: typeof Info }> = {
  success: { border: 'border-[#22D3A3]/25', icon: '#22D3A3', Icon: CheckCircle2 },
  danger: { border: 'border-[#F87171]/25', icon: '#F87171', Icon: AlertTriangle },
  info: { border: 'border-[#19D3F3]/25', icon: '#19D3F3', Icon: Info },
};

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(onClose, 4500);
    return () => window.clearTimeout(timeout);
  }, [toast, onClose]);

  if (!toast) return null;

  const tone = toneStyles[toast.tone || 'info'];
  const Icon = tone.Icon;

  return (
    <div className="fixed bottom-5 right-5 z-[80] max-w-sm rounded-xl border bg-[#06192C] p-4 shadow-2xl shadow-black/40">
      <div className={`absolute inset-0 rounded-xl border ${tone.border} pointer-events-none`} />
      <div className="relative flex gap-3">
        <Icon size={17} color={tone.icon} strokeWidth={2} className="mt-0.5 flex-shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-[#EAF4FF]">{toast.title}</p>
          {toast.message && <p className="mt-1 text-[12px] leading-relaxed text-[#94A7BD]">{toast.message}</p>}
        </div>
        <button className="text-[#566E8A] transition-colors hover:text-[#EAF4FF]" onClick={onClose} type="button">
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
