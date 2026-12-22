import type { ButtonHTMLAttributes } from 'react';

const styles = {
  primary: 'bg-accent text-ground hover:bg-accent-light',
  secondary: 'border border-line bg-surface hover:border-ink',
};

export const buttonClass = (variant: keyof typeof styles = 'primary') =>
  `inline-flex min-h-11 items-center justify-center rounded-lg px-6 font-semibold transition disabled:opacity-50 ${styles[variant]}`;

export function Button({
  variant,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof styles }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
