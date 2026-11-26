import type { ServiceError } from '@/application/errors';
import type { ValidationIssue } from '@/domain/rules/validation';
import { t } from '@/localization/i18n';
import { showToast, type ViewStore } from '../../state/viewStore';

export function describeError(e: ServiceError): string {
  switch (e.code) {
    case 'validation': return t.errors[e.issues[0]?.code ?? 'invalid'];
    case 'cycle': return t.errors.cycle;
    case 'stale': return t.errors.stale;
    case 'storage': return t.errors.storage;
    case 'not-found': return t.errors.notFound;
    case 'forbidden': return t.errors.forbidden;
    case 'nothing-to-undo': return t.errors.nothingToUndo;
    case 'apply-blocked': return t.scenario.blockers[e.blockers[0]?.code ?? 'invalid'];
  }
}

/** Maps validation issues to a per-field message lookup for forms. */
export function fieldErrors(e: ServiceError | null): Record<string, string> {
  if (!e) return {};
  if (e.code === 'cycle') return { dependsOn: t.errors.cycle };
  if (e.code !== 'validation') return {};
  return Object.fromEntries(e.issues.map((i: ValidationIssue) => [i.field, t.errors[i.code]]));
}

type Outcome<T> = { ok: true; value: T } | { ok: false; error: ServiceError };

/** Runs a use case and reports failures as an error toast; returns the result for the caller. */
export async function run<T>(view: ViewStore, action: Promise<Outcome<T>>, success?: string): Promise<Outcome<T>> {
  const r = await action;
  if (!r.ok) showToast(view, describeError(r.error), 'error');
  else if (success) showToast(view, success);
  return r;
}
