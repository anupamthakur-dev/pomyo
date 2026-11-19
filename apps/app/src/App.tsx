import { useBootStore } from "./store/boot.store";
import CanvasContainer from "./components/canvas/canvas";
import BigDigit from "./components/BigDigit";
import Model from "./components/tomato";
import ModelGroup from "./components/canvas/modelGroup";
import ActionToolWrapper from "./components/ActionToolWrapper";
import TodoPanel from "./components/panel/todoPanel";

import SyncTimerTotitle from "./components/SyncTimerToTitle";
import { PomyoLoader } from "./components/PomyoLoader";

import { Button } from "@pomyo/ui";
import { PlayIcon as Play, PauseIcon as Pause, ArrowArcRightIcon as ArrowRight,GearIcon as Settings } from "@phosphor-icons/react";
import { Outlet } from "react-router";

export function ButtonDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4 p-8 z-[999px] border">
      <Button leftIcon={<Play size={18} />}>
        Start Focus
      </Button>

      <Button variant="secondary" leftIcon={<Pause size={18} />}>
        Pause
      </Button>

      <Button variant="outline" rightIcon={<ArrowRight size={18} />}>
        Explore Features
      </Button>

      <Button variant="ghost" size="icon" aria-label="Settings">
        <Settings size={20} />
      </Button>

      <Button loading>
        Saving
      </Button>
    </div>
  );
}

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
