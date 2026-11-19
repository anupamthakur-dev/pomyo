import { NavLink, Outlet } from "react-router";
import Navbar from "../../components/navbar/Navbar";
export function WorkspaceLayout() {
  return (
    <main>
    <Navbar/>
      <h1>Workspace</h1>

      <nav aria-label="Workspace">
        <NavLink to="/workspace" end>
          Overview
        </NavLink>
        <NavLink to="/workspace/todos">Todos</NavLink>
        <NavLink to="/workspace/analytics">Analytics</NavLink>
      </nav>

      <Outlet />
    
    </main>
  );
}