import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { connectPomyo } from "./connectPomyo";
import { connectAuthenticatedPomyo } from "./connectAuthenticatedPomyo";
import { useTimerClient } from "./features/timer";
import { createGuestSessionStorage } from "./features/storage/guest";
import { createAuthenticatedPersistence } from "./features/storage/indexeddb/authenticated-persistence";
import type { Todo } from "./features/todos/collection";
import type { SessionRecord } from "./features/timer/engine/types";
import type { Preferences } from "./features/settings";
import { useAuth } from "./features/auth";
import { TodoCompletionToast } from "./features/todos/components/TodoCompletionToast";
import { PomyoSyncEngine, type SyncSnapshot } from "./features/sync";

interface PomyoServices {
  settings: {
    getSnapshot: () => Preferences;
    subscribe: (listener: () => void) => () => void;
    save: (draft: Preferences) => void | Promise<void>;
    revision: number;
  };
  history: {
    getSnapshot: () => readonly SessionRecord[];
    subscribe: (listener: () => void) => () => void;
    record: (record: SessionRecord) => void | Promise<void>;
    getAll: () => SessionRecord[];
    forTodo: (id: string) => SessionRecord[];
    completedForTodo: (id: string) => SessionRecord[];
    countsByTodo: () => Map<string, number>;
  };
  todos: {
    getSnapshot: () => Todo[];
    subscribe: (listener: () => void) => () => void;
    save: (title: string, estimate: number, id?: string) => void | Promise<void>;
    completeManually: (id: string) => boolean | Promise<boolean>;
    completeByTimer: (id: string, sessionId: string) => void | Promise<void> | boolean | Promise<boolean>;
    completeAtTarget: (id: string, sessionId: string, completed: number) => boolean | Promise<boolean>;
    reopen: (id: string) => boolean | Promise<boolean>;
    resolveTargetNotice: (id: string, sessionId: string, extend: boolean) => boolean | Promise<boolean>;
    remove: (id: string) => void | Promise<void>;
  };
  sound: { mute: () => void; play: (settings: Preferences["sound"]) => void; close: () => void };
  chooseTodo: (id: string | null) => void;
  setOnce: (seconds: number) => void;
  sync: {
    getSnapshot: () => SyncSnapshot;
    subscribe: (listener: () => void) => () => void;
    syncNow: () => Promise<SyncSnapshot>;
  } | null;
  dispose: () => void;
}

const Context = createContext<PomyoServices | null>(null);

export function PomyoProvider({ children }: { children: ReactNode }) {
  const timer = useTimerClient();
  const { user, isLoading: authLoading } = useAuth();
  const [services, setServices] = useState<PomyoServices | null>(null);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  useEffect(() => {
    setServices(null);
    setInitializationError(null);
    if (authLoading) return;

    let cancelled = false;
    let instance: PomyoServices | null = null;

    if (!user) {
      instance = {
        ...connectPomyo(timer, createGuestSessionStorage(window.sessionStorage)),
        sync: null,
      };
      setServices(instance);
    } else {
      void (async () => {
        let persistence: Awaited<ReturnType<typeof createAuthenticatedPersistence>> | null = null;
        let sync: PomyoSyncEngine | null = null;
        try {
          persistence = await createAuthenticatedPersistence(user.id);
          sync = new PomyoSyncEngine(persistence);
          // Hydrate the local account cache first. Cloud synchronization starts
          // after services mount so an offline or slow network never blocks Pomyo.
          const snapshot = await persistence.load();
          if (cancelled) {
            sync.dispose();
            persistence.close();
            return;
          }
          // The authenticated TimerProvider bootstraps only this user's checkpoint.
          // Pending sessions in that checkpoint therefore belong to this account.
          instance = connectAuthenticatedPomyo(timer, persistence, snapshot, sync);
          setServices(instance);
        } catch (error) {
          sync?.dispose();
          persistence?.close();
          if (!cancelled) {
            console.error("Could not initialize authenticated Pomyo storage.", error);
            setInitializationError(error instanceof Error ? error.message : "Could not load your local Pomyo data.");
            setServices(null);
          }
        }
      })();
    }

    return () => {
      cancelled = true;
      instance?.dispose();
    };
  }, [timer, user?.id, authLoading]);

  const snapshot = useSyncExternalStore(timer.subscribe, timer.getSnapshot);
  if (authLoading || snapshot.connection === "connecting") return null;
  if (initializationError) return <p role="alert">Could not load Pomyo data: {initializationError}</p>;
  if (!services) return null;
  if (snapshot.connection === "failed") return <p role="alert">{snapshot.error}</p>;
  if ((snapshot.pomodoro.revision ?? -1) < 0) return null;

  return (
    <Context.Provider value={services}>
      {children}
      <TodoCompletionToast />
    </Context.Provider>
  );
}

export function usePomyo() {
  const services = useContext(Context);
  if (!services) throw Error("Pomyo services are not ready yet.");
  return services;
}

export function usePreferences() {
  const { settings } = usePomyo();
  return useSyncExternalStore(settings.subscribe, settings.getSnapshot);
}
