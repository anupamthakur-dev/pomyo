import {
  Container,
  Heading,
  Section,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@pomyo/ui";
import { NavLink, Outlet, useLocation } from "react-router";

const pages = [
  {
    slug:"overview",
    label:'Overview',
    to:"/workspace"
  },
  {
    slug:"todos",
    label:'Todos',
    to:"/workspace/todos"
  },
  {
    slug:'analytics',
    label:'Analytics',
    to:"/workspace/analytics"
  },
  {
    slug:'history',
    label:'Your activity',
    to:"/workspace/history"
  }
]

function getActiveTab(pathname: string): string {
  // 1. Remove query params (?tabs=Open) and hashes (#top)
  const cleanPath = pathname.split(/[?#]/)[0];
  
  // 2. Get the last segment
  const route = cleanPath.split('/').filter(Boolean).pop();
  
  // 3. Match against your pages array with a fallback
  const activePage = pages.find((page) => page.slug === route);

  return activePage?.slug ?? 'overview'; // Or '' if you don't want a default tab
}


export function WorkspaceLayout() {
  const { pathname } = useLocation();

  const activeTab = getActiveTab(pathname);

  return (
    <Section spacing="none">
      <Container size="wide" >
        <Heading as="h1">Workspace</Heading>

        <Tabs value={activeTab} className="mt-4">
          <TabsList>
            {
              pages.map((page)=><TabsTrigger key={page.slug} value={page.slug} asChild>
              <NavLink to={page.to} end>
                {page.label}
              </NavLink>
            </TabsTrigger>)
            }
           
          </TabsList>
        </Tabs>
        <Separator className="my-2"/>

        <Outlet />
      </Container>
    </Section>
  );
}