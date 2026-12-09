import { useSyncExternalStore } from "react";
import { usePomyo } from "../../../PomyoProvider";

export function useSessionHistory() {
  const { history } = usePomyo();

  return useSyncExternalStore(
    history.subscribe,
    history.getSnapshot,
    history.getSnapshot,
  );
}