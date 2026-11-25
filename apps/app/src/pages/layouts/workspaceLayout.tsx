import {
  Container,
  Heading,
  Section,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@pomyo/ui";
import { NavLink, Outlet, useLocation } from "react-router";

export function WorkspaceLayout() {
  const { pathname } = useLocation();

  const activeTab = pathname.endsWith("/todos")
    ? "todos"
    : pathname.endsWith("/analytics")
      ? "analytics"
      : "overview";

  return (
    <Section spacing="none">
      <Container size="wide" className="space-y-4">
        <Heading as="h1">Workspace</Heading>

        <Tabs value={activeTab}>
          <TabsList>
            <TabsTrigger value="overview" asChild>
              <NavLink to="/workspace" end>
                Overview
              </NavLink>
            </TabsTrigger>

            <TabsTrigger value="todos" asChild>
              <NavLink to="/workspace/todos">
                Todos
              </NavLink>
            </TabsTrigger>

            <TabsTrigger value="analytics" asChild>
              <NavLink to="/workspace/analytics">
                Analytics
              </NavLink>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Outlet />
      </Container>
    </Section>
  );
}