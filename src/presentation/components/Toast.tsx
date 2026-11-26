import { useEffect } from 'react';
import { useApp, useView } from '../state/hooks';

export function Toast() {
  const { view } = useApp();
  const toast = useView((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => view.setState((s) => (s.toast?.id === toast.id ? { ...s, toast: null } : s)), toast.tone === 'error' ? 5200 : 2400);
    return () => clearTimeout(timer);
  }, [toast, view]);
  if (!toast) return null;
  return <div key={toast.id} className={`chr-toast chr-toast--${toast.tone}`} role="status" aria-live="polite">{toast.text}</div>;
}
