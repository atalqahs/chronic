import type { ApplyBlocker } from '@/domain/scenarios/apply';
import type { ValidationIssue } from '@/domain/rules/validation';

export type ServiceError =
  | { readonly code: 'validation'; readonly issues: readonly ValidationIssue[] }
  | { readonly code: 'cycle'; readonly path: readonly string[] }
  | { readonly code: 'not-found' }
  | { readonly code: 'forbidden'; readonly reason: 'main-timeline' | 'sub-exists' | 'sandbox-parent' | 'invalid-base' }
  | { readonly code: 'stale' }
  | { readonly code: 'apply-blocked'; readonly blockers: readonly ApplyBlocker[] }
  | { readonly code: 'nothing-to-undo' }
  | { readonly code: 'storage'; readonly message: string };
