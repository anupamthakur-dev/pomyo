/**
 * Synchronous key-value storage required by the current local feature stores.
 *
 * This intentionally mirrors the subset of the Web Storage API used by Pomyo.
 * It is not the contract for IndexedDB or remote repositories; those are
 * asynchronous and will use separate repository interfaces.
 */
export interface KeyValueStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
