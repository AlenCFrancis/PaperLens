import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'error';
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  children,
  className = '',
  style,
  ...props
}) => {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-[14px]';

  const variants: Record<string, React.CSSProperties> = {
    primary: {
      background: '#19D3F3',
      color:      '#020B18',
    },
    secondary: {
      background:  'rgba(25,211,243,0.10)',
      color:       '#19D3F3',
      border:      '1px solid rgba(25,211,243,0.25)',
    },
    ghost: {
      background:  'transparent',
      color:       '#94A7BD',
    },
    error: {
      background:  'rgba(248,113,113,0.10)',
      color:       '#F87171',
      border:      '1px solid rgba(248,113,113,0.25)',
    },
  };

  return (
    <button
      className={`${base} ${className}`}
      style={{ ...variants[variant], ...style }}
      {...props}
    >
      {children}
    </button>
  );
};
