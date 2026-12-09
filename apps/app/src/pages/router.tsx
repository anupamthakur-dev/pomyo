import { createBrowserRouter } from "react-router";
import  AppLayout  from "../App";
import { WorkspaceLayout } from "./layouts/workspaceLayout";
import { FocusSpacePage } from "./routes/focus-space/FocusSpacePage";
import SettingsRoute from "./routes/Settings";
import Layout from "./routes/Layout";
import {Overview,Todos,Analytics} from "./routes/workspace"
import { History } from "./routes/workspace/pages/history/History";
import { RequireAuth } from "../features/auth";
import AuthPage from "./routes/auth/AuthPage";
import AuthCallbackPage from "./routes/auth/AuthCallbackPage";


export const router = createBrowserRouter([
  {
    Component: AppLayout,
    children: [
      { index: true, Component: FocusSpacePage },
      { path: "auth", Component: AuthPage },
      { path: "auth/callback", Component: AuthCallbackPage },
      {
        Component: Layout, // Common nav/layout
        children: [
          {
            Component: RequireAuth,
            children: [
              {
                path: "workspace",
                Component: WorkspaceLayout, // Workspace-specific layout
                children: [
                  { index: true, Component: Overview },
                  { path: "todos", Component: Todos },
                  { path: "analytics", Component: Analytics },
                  { path: "history", Component: History },
                ],
              },
            ],
          },
          {
            path: "settings",
            children: [{ index: true, Component: SettingsRoute }],
          },
        ],
      },
    ],
  },
]);