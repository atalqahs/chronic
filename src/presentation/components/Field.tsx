import { useId, type ReactNode } from 'react';

export function Field({ label, error, children, hint }: { label: string; error?: string | undefined; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={`chr-field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id} className="chr-field__label">{label}</label>
      {children(id)}
      {hint && !error && <p className="chr-field__hint">{hint}</p>}
      {error && <p className="chr-field__error" role="alert">{error}</p>}
    </div>
  );
}

export function Chips<T extends string>({ value, options, onChange, label, multiple = false }: {
  value: readonly T[]; options: readonly { value: T; label: string; color?: string }[]; onChange: (next: T[]) => void; label: string; multiple?: boolean;
}) {
  const toggle = (v: T) => {
    if (!multiple) return onChange([v]);
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  return (
    <div className="chr-chips" role={multiple ? 'group' : 'radiogroup'} aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role={multiple ? 'checkbox' : 'radio'} aria-checked={value.includes(o.value)}
          className={`chr-chip ${value.includes(o.value) ? 'is-on' : ''}`} onClick={() => toggle(o.value)}
          style={o.color ? ({ '--chip-color': o.color } as React.CSSProperties) : undefined}>
          {o.color && <i className="chr-chip__swatch" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}
