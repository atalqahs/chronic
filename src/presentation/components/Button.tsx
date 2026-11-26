import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'quiet' | 'danger' | 'ghost';

export function Button({ variant = 'quiet', icon, children, className = '', ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: IconName; children?: ReactNode }) {
  return (
    <button type="button" className={`chr-btn chr-btn--${variant} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children && <span>{children}</span>}
    </button>
  );
}

export function IconButton({ icon, label, active = false, className = '', ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; active?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} className={`chr-iconbtn ${active ? 'is-active' : ''} ${className}`} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
