import type { PropsWithChildren } from "react";
import ThemeProvider, { useTheme } from "./ThemeProvider";
import { Toaster, TooltipProvider } from "@pomyo/ui";
import { TimerProvider } from "../features/timer";
import { PomyoProvider } from "../PomyoProvider";
import { PomyoDialProvider } from "../features/pomyo-dial";
import { AuthProvider } from "../features/auth";
import TimerDocumentTitle from "../features/timer/react/TimerDocumentTitle";

function AppToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} />;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TimerProvider>
          <PomyoProvider>
            <TimerDocumentTitle />
            <PomyoDialProvider>
              <TooltipProvider>{children}</TooltipProvider>
            </PomyoDialProvider>
          </PomyoProvider>
        </TimerProvider>
      </AuthProvider>
      <AppToaster />
    </ThemeProvider>
  );
}
