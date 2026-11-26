export type PersistenceStatus = 'persisted' | 'best-effort' | 'unsupported';

/**
 * Asks the browser to keep this origin's storage. A grant reduces eviction risk; it is not a
 * guarantee that data lives forever (and Safari may still evict non-installed sites).
 */
export async function requestPersistentStorage(): Promise<PersistenceStatus> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage?.persist) return 'unsupported';
  try {
    if (await storage.persisted()) return 'persisted';
    return (await storage.persist()) ? 'persisted' : 'best-effort';
  } catch {
    return 'best-effort';
  }
}
