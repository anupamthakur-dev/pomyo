import type { TimerClient } from "./timer-client";

export interface TimerPlugin {
  id: string;
  /** Attach subscriptions and return their cleanup. */
  attach(client: TimerClient): () => void;
}

export class TimerPlugins {
  private cleanups = new Map<string, () => void>();
private readonly client: TimerClient;
  constructor(client: TimerClient) {
    this.client = client;
  }

  register(plugin: TimerPlugin): void {
    if (this.cleanups.has(plugin.id)) return;
    const cleanup = plugin.attach(this.client);
    this.cleanups.set(plugin.id, cleanup);
  }

  unregister(id: string): void {
    const cleanup = this.cleanups.get(id);
    if (!cleanup) return;
    this.cleanups.delete(id);
    cleanup();
  }

  clear(): void {
    for (const id of [...this.cleanups.keys()]) {
      try { this.unregister(id); }
      catch (error) { console.error("Timer plugin cleanup failed", error); }
    }
  }
}
