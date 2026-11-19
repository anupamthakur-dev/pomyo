import { createBrowserRouter } from "react-router";
import  AppLayout  from "../App";
import { WorkspaceLayout } from "./layouts/workspaceLayout";
import { FocusSpacePage } from "./routes/focus-space/FocusSpacePage";
import SettingsRoute from "./routes/Settings";
import Layout from "./routes/Layout";

function OverviewPage(){
  return<h1>Overview Page</h1>
}
function TodosPage(){
  return<h1>Tosoa Page</h1>
}
function AnalyticsPage(){
  return<h1>Analytics Page</h1>
}




export const router = createBrowserRouter([
  {
    Component: AppLayout,
    children: [
      { index: true, Component: FocusSpacePage },
      {
        path: "workspace",
        Component: WorkspaceLayout,
        children: [
          { index: true, Component: OverviewPage },
          { path: "todos", Component: TodosPage },
          { path: "analytics", Component: AnalyticsPage },
        ],
      },
      {
        path:"settings",
        Component: Layout,
        children:[{
          index:true,Component:SettingsRoute
        }]
      }
    ],
  },
]);