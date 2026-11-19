import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { TimerClient } from "../engine/timer-client";

const TimerContext = createContext<TimerClient | null>(null);

/** Mount above route layouts so navigation does not reset the timer. */
export function TimerProvider({ children, fallback = null, serverTimeUrl, storageKey }: {
  children: ReactNode;
  fallback?: ReactNode;
  serverTimeUrl?: string;
  storageKey?: string;
}) {
  const [client, setClient] = useState<TimerClient | null>(null);

  useEffect(() => {
    const instance = new TimerClient({ serverTimeUrl, storageKey });
    setClient(instance);
    return () => instance.destroy();
  }, [serverTimeUrl, storageKey]);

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
