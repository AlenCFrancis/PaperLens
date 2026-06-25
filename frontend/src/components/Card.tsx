import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
}

export const Card: React.FC<CardProps> = ({ children, className = '', onClick, style }) => {
  return (
    <div
      onClick={onClick}
      className={`card-hover rounded-[20px] ${onClick ? 'cursor-pointer' : ''} ${className}`}
      style={{
        background: '#06192C',
        border:     '1px solid rgba(255,255,255,0.08)',
        boxShadow:  '0 4px 24px rgba(0,0,0,0.35)',
        ...style,
      }}
    >
      {children}
    </div>
  );
};
