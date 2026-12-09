import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/dm-sans";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import "./index.css";

import { AppProviders } from "./providers/AppProviders.tsx";
import { router } from "./pages/router.tsx";

const rootEl = document.getElementById("root")!;
rootEl.style.display = "block";

createRoot(rootEl).render(
  <StrictMode>
        <AppProviders>
      <RouterProvider router={router}/>
    </AppProviders>
    
  </StrictMode>
);
