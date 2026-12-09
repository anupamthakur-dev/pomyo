import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { connectPomyo } from "./connectPomyo";
import { useTimerClient } from "./features/timer";
import { createGuestSessionStorage } from "./features/storage/guest";
import { TodoCompletionToast } from "./features/todos/components/TodoCompletionToast";
import { openPomyoDatabase } from "./features/storage";

type Services = ReturnType<typeof connectPomyo>;
const Context = createContext<Services | null>(null);

export function PomyoProvider({ children }: { children: ReactNode }) {
  const timer = useTimerClient();
  const [services, setServices] = useState<Services | null>(null);

  useEffect(() => {
    
    const guestStorage = createGuestSessionStorage(window.sessionStorage);
    const instance = connectPomyo(timer, guestStorage);
    setServices(instance);
    return () => instance.dispose();
  }, [timer]);

  const snapshot = useSyncExternalStore(timer.subscribe, timer.getSnapshot);
  if (!services || snapshot.connection === "connecting") return null;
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
  if (!services) throw Error("Mount PomyoProvider inside TimerProvider.");
  return services;
}

export function usePreferences() {
  const { settings } = usePomyo();
  return useSyncExternalStore(settings.subscribe, settings.getSnapshot);
}
