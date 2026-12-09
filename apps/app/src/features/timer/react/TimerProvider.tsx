import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { TimerClient } from "../engine/timer-client";
import { createGuestSessionStorage, type KeyValueStorage } from "../../storage/guest";

const TimerContext = createContext<TimerClient | null>(null);

/** Mount above route layouts so navigation does not reset the timer. */
export function TimerProvider({ children, fallback = null, serverTimeUrl, storageKey, storage }: {
  children: ReactNode;
  fallback?: ReactNode;
  serverTimeUrl?: string;
  storageKey?: string;
  storage?: KeyValueStorage;
}) {
  const [client, setClient] = useState<TimerClient | null>(null);

  useEffect(() => {
    const checkpointStorage = storage ?? createGuestSessionStorage(window.sessionStorage);
    const instance = new TimerClient({ storage: checkpointStorage, serverTimeUrl, storageKey });
    setClient(instance);
    return () => instance.destroy();
  }, [serverTimeUrl, storageKey, storage]);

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
