"use client";

import {
  createContext,
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useTimerClient } from "../../timer";
import { usePomyo } from "../../../PomyoProvider";
import type { Draft } from "../type";

type PomyoDialContextValue = {
  draft: Draft | null;
  open: (opener?: HTMLElement | null) => void;
  close: () => void;
  change: (draft: Draft | null) => void;
};

export const PomyoDialContext =
  createContext<PomyoDialContextValue | null>(null);

type PomyoDialProviderProps = {
  children: ReactNode;
};

export function PomyoDialProvider({ children }: PomyoDialProviderProps) {
  const [draft, change] = useState<Draft | null>(null);

  const client = useTimerClient();
  const { settings } = usePomyo();

  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback(
    (element?: HTMLElement | null) => {
      if (element) opener.current = element;

      const state = client.getSnapshot();
      const phase = state.pomodoro.phase;

      const isIdleSession =
        state.connection === "ready" &&
        state.timer.status === "idle";

      change({
        target: isIdleSession ? "session" : phase,
        phase,
        seconds: isIdleSession
          ? state.timer.remainingSeconds
          : settings.getSnapshot().timer.durations[phase],
      });
    },
    [client, settings],
  );

  const close = useCallback(() => {
    change(null);

    requestAnimationFrame(() => {
      if (opener.current?.isConnected) {
        opener.current.focus();
      }

      opener.current = null;
    });
  }, []);

  return (
    <PomyoDialContext.Provider
      value={{ draft, open, close, change }}
    >
      {children}
    </PomyoDialContext.Provider>
  );
}