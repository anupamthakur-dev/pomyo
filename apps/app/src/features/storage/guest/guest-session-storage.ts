import type { KeyValueStorage } from "./contracts";

const GUEST_NAMESPACE = "pomyo.guest.v1:";

/**
 * Namespaced adapter over sessionStorage.
 *
 * sessionStorage is isolated by top-level browsing context (tab) and survives
 * reloads in that tab. The namespace keeps Pomyo keys separate from unrelated
 * application keys in the same Storage object.
 */
export class GuestSessionStorage implements KeyValueStorage {
  private readonly backing: KeyValueStorage;

  constructor(backing: KeyValueStorage) {
    this.backing = backing;
  }

  get length(): number {
    let count = 0;
    for (let index = 0; index < this.backing.length; index++) {
      if (this.backing.key(index)?.startsWith(GUEST_NAMESPACE)) count++;
    }
    return count;
  }

  key(index: number): string | null {
    if (!Number.isInteger(index) || index < 0) return null;

    let current = 0;
    for (let backingIndex = 0; backingIndex < this.backing.length; backingIndex++) {
      const key = this.backing.key(backingIndex);
      if (!key?.startsWith(GUEST_NAMESPACE)) continue;
      if (current === index) return key.slice(GUEST_NAMESPACE.length);
      current++;
    }
    return null;
  }

  getItem(key: string): string | null {
    return this.backing.getItem(this.qualify(key));
  }

  setItem(key: string, value: string): void {
    this.backing.setItem(this.qualify(key), value);
  }

  removeItem(key: string): void {
    this.backing.removeItem(this.qualify(key));
  }

  private qualify(key: string): string {
    return `${GUEST_NAMESPACE}${key}`;
  }
}

/** Create a Pomyo guest adapter for the current tab's sessionStorage. */
export function createGuestSessionStorage(
  backing: KeyValueStorage = window.sessionStorage,
): GuestSessionStorage {
  return new GuestSessionStorage(backing);
}
