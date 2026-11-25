import type { PropsWithChildren } from "react";
import ThemeProvider, { useTheme } from "./ThemeProvider";
import { Toaster, TooltipProvider } from "@pomyo/ui";
import ModalProvider from "../context/modalProvider";
import { TomatoProvider } from "../context/tomatoProvider";
import { TimerProvider } from "../features/timer";
import { PomyoProvider } from "../PomyoProvider";
import { PomyoDialProvider } from "../features/pomyo-dial";
import TimerDocumentTitle from "../features/timer/react/TimerDocumentTitle";

function AppToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} />;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <TimerProvider>
        <PomyoProvider>
        <TimerDocumentTitle/>
          <PomyoDialProvider>
          <TooltipProvider>
            <TomatoProvider>
              <ModalProvider>{children}</ModalProvider>
            </TomatoProvider>
          </TooltipProvider>
          </PomyoDialProvider>
        </PomyoProvider>
      </TimerProvider>
      <AppToaster />
    </ThemeProvider>
  );
}
