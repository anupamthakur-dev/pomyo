import { Outlet } from "react-router";
import "./App.css";



// function App() {
//   const isBooted = useBootStore((s) => s.isBooted);

//   if (!isBooted) return <PomyoLoader />;
//   return (
//     <>
//       <SyncTimerTotitle />
//       <main className="main-container">
//         <BigDigit />
//         <CanvasContainer>
//           <ModelGroup>
//             <Model key={"tomato-modal"} />
//           </ModelGroup>
//         </CanvasContainer>

//         <ActionToolWrapper />

//         <TodoPanel />
//       </main>
//     </>
//   );
// }



export function AppLayout() {
  return (
   <Outlet/>
  );
}

export default AppLayout;
