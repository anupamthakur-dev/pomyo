import { createBrowserRouter } from "react-router";
import  AppLayout  from "../App";
import { WorkspaceLayout } from "./layouts/workspaceLayout";
import { FocusSpacePage } from "./routes/focus-space/FocusSpacePage";
import SettingsRoute from "./routes/Settings";
import Layout from "./routes/Layout";
import {Overview,Todos,Analytics} from "./routes/workspace"
import { History } from "./routes/workspace/pages/history/History";


export const router = createBrowserRouter([
  {
    Component: AppLayout,
    children: [
      { index: true, Component: FocusSpacePage },
      {
        Component: Layout, // Common nav/layout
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
          {
            path: "settings",
            children: [{ index: true, Component: SettingsRoute }],
          },
        ],
      },
    ],
  },
]);