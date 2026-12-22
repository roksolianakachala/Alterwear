import type { ButtonHTMLAttributes } from 'react';

const styles = {
  primary: 'bg-curtain text-white hover:bg-curtain-dark',
  secondary: 'border border-line bg-surface hover:border-ink',
  gold: 'bg-gold text-ink hover:brightness-95',
};

export const buttonClass = (variant: keyof typeof styles = 'primary') =>
  `inline-flex min-h-11 items-center justify-center rounded-full px-6 font-semibold transition disabled:opacity-50 ${styles[variant]}`;

export function Button({
  variant,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof styles }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
