
import type { PropsWithChildren } from "react";
import ThemeProvider from "./ThemeProvider";
import { TooltipProvider } from "@pomyo/ui";
import ModalProvider from "../context/modalProvider";
import { TomatoProvider } from "../context/tomatoProvider";
import { TimerProvider } from "../features/timer";
import { PomyoProvider } from "../PomyoProvider";


export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <TimerProvider>
      <PomyoProvider>
        <TooltipProvider>
          <TomatoProvider>
          <ModalProvider>
{children}
</ModalProvider>
</TomatoProvider>
</TooltipProvider>
</PomyoProvider>
</TimerProvider>
    </ThemeProvider>
  );
}