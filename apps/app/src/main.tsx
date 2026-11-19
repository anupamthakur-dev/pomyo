import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/dm-sans";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import "./index.css";
import './core/bootstrap.ts';
import './store/store-sync.ts';
import App from "./App.tsx";
// before monorepo migration
import { TomatoProvider } from "./context/tomatoProvider.tsx";

import ModalProvider from "./context/modalProvider.tsx";
import ThemeProvider from "./context/themeProvider.tsx";

import { SettingsHydrationGate } from "./components/SettingHydrationGate.tsx";

import PomodoroAudioEffects from "./components/PomodoroAudioEffect.tsx";
import NotifyHost from "./components/NotifyHost.tsx";
import { AppProviders } from "./providers/AppProviders.tsx";
import { router } from "./pages/router.tsx";

const rootEl = document.getElementById("root")!;
rootEl.style.display = "block";

createRoot(rootEl).render(
  <StrictMode>
    {/* <ThemeProvider>
      <TomatoProvider>
        <ModalProvider>
          <SettingsHydrationGate />
        
          <PomodoroAudioEffects />
          <App />
          <NotifyHost/>
        </ModalProvider>
      </TomatoProvider>
    </ThemeProvider> */}
    <AppProviders>
      <RouterProvider router={router}/>
    </AppProviders>
    
  </StrictMode>
);
