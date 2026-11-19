import { Outlet } from "react-router";
import Navbar from "../../components/navbar/Navbar";

export default function Layout(){
    return(<main>
        <Navbar/>
        <Outlet/>
    </main>)
}