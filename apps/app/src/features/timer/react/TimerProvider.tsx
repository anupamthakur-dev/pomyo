import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { TimerClient } from "../engine/timer-client";
import { createGuestSessionStorage, type KeyValueStorage } from "../../storage/guest";
import { useAuth } from "../../auth";
import { createAuthenticatedPersistence } from "../../storage/indexeddb/authenticated-persistence";
import { isCheckpoint } from "../engine/checkpoint";

const TimerContext = createContext<TimerClient | null>(null);

/** A stable tab token keeps same-account tabs from overwriting each other's timer. */
function getAccountTimerCheckpointId(): string {
  const key = "pomyo.timer.tab-id.v1";
  try {
    let tabId = window.sessionStorage.getItem(key);
    if (!tabId) {
      tabId = crypto.randomUUID();
      window.sessionStorage.setItem(key, tabId);
    }
    return `active-timer:${tabId}`;
  } catch {
    // If session storage is unavailable, preserve isolation for this page load.
    return `active-timer:${crypto.randomUUID()}`;
  }
}

/** Mount above route layouts so navigation does not reset the timer. */
export function TimerProvider({ children, fallback = null, serverTimeUrl, storageKey, storage }: {
  children: ReactNode;
  fallback?: ReactNode;
  serverTimeUrl?: string;
  storageKey?: string;
  storage?: KeyValueStorage;
}) {
  const { user, isLoading: authLoading } = useAuth();
  const [clientEntry, setClientEntry] = useState<{ ownerId: string | null; client: TimerClient } | null>(null);
  const [errorEntry, setErrorEntry] = useState<{ ownerId: string; message: string } | null>(null);

  useEffect(() => {
    setClientEntry(null);
    setErrorEntry(null);
    if (authLoading) return;

    let cancelled = false;
    let instance: TimerClient | null = null;
    let persistence: Awaited<ReturnType<typeof createAuthenticatedPersistence>> | null = null;

    if (!user) {
      instance = new TimerClient({
        storage: storage ?? createGuestSessionStorage(window.sessionStorage),
        serverTimeUrl,
        storageKey,
      });
      setClientEntry({ ownerId: null, client: instance });
    } else {
      void (async () => {
        try {
          persistence = await createAuthenticatedPersistence(user.id);
          const checkpointId = getAccountTimerCheckpointId();
          const record = await persistence.getTimerCheckpoint(checkpointId);
          if (cancelled) {
            persistence.close();
            return;
          }
          const checkpoint = record && isCheckpoint(record.checkpoint)
            ? record.checkpoint
            : null;
          instance = new TimerClient({
            initialCheckpoint: checkpoint,
            persistCheckpoint: async (nextCheckpoint) => {
              if (!persistence) throw new Error("Account checkpoint storage is unavailable.");
              await persistence.putTimerCheckpoint(nextCheckpoint, checkpointId);
            },
            serverTimeUrl,
          });
          setClientEntry({ ownerId: user.id, client: instance });
        } catch (error) {
          persistence?.close();
          if (!cancelled) {
            setErrorEntry({
              ownerId: user.id,
              message: error instanceof Error ? error.message : "Could not initialize your account timer.",
            });
          }
        }
      })();
    }

    return () => {
      cancelled = true;
      if (instance) {
        instance.destroy();
        void instance.flushCheckpoints().finally(() => persistence?.close());
      } else {
        persistence?.close();
      }
    };
  }, [authLoading, user?.id, serverTimeUrl, storageKey, storage]);

  if (authLoading) return fallback;
  const ownerId = user?.id ?? null;
  if (errorEntry?.ownerId === user?.id && errorEntry) {
    return <p role="alert">Could not initialize timer: {errorEntry.message}</p>;
  }
  const client = clientEntry?.ownerId === ownerId ? clientEntry.client : null;
  if (!client) return fallback;
  return <TimerContext.Provider value={client}>{children}</TimerContext.Provider>;
}

export function useTimerClient(): TimerClient {
  const client = useContext(TimerContext);
  if (!client) throw new Error("useTimerClient requires TimerProvider.");
  return client;
}

export function useTimer() {
  const client = useTimerClient();
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot);
  return { ...snapshot, send: client.send };
}
