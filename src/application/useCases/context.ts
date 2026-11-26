import type { ChronosDocument } from '@/domain/model/document';
import type { Committer } from '../committer';
import type { DocumentStore } from '../documentStore';
import type { Clock, IdGenerator } from '../ports';

export interface UseCaseContext {
  readonly store: DocumentStore;
  readonly committer: Committer;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly doc: () => ChronosDocument;
}
