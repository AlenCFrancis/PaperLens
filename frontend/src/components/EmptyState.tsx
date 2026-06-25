import React from 'react';
import { FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, icon }) => {
  return (
    <div
      className="flex flex-col items-center justify-center p-14 rounded-[20px] text-center"
      style={{ border: '1px dashed rgba(255,255,255,0.10)', background: 'rgba(6,25,44,0.40)' }}
    >
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5"
        style={{ background: 'rgba(25,211,243,0.08)' }}
      >
        {icon ?? <FolderOpen size={24} strokeWidth={1.75} color="#19D3F3" />}
      </div>
      <h3 className="text-[16px] font-semibold text-[#EAF4FF] mb-2">{title}</h3>
      <p className="text-[14px] text-[#566E8A] max-w-xs leading-relaxed">{description}</p>
    </div>
  );
};
