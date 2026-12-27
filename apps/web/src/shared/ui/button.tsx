import type { ButtonHTMLAttributes } from 'react';

const styles = {
  primary: 'ticket-primary',
  secondary: 'ticket-secondary',
};

export const buttonClass = (variant: keyof typeof styles = 'primary') =>
  `ticket inline-flex min-h-11 items-center justify-center px-6 font-semibold disabled:opacity-50 ${styles[variant]}`;

export function Button({
  variant,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof styles }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
