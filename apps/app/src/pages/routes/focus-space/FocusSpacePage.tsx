import Navbar from "../../../components/navbar/Navbar";
import { FocusCanvas } from "../../../features/focus-scene";
import { TimerDigits } from "./components/TimerDigit";
import { FocusSpaceLayout } from "../../layouts/FocusSpaceLayout";
import FocusSpaceControls from "./components/FocusSpaceControls";
import "./style.css";

export function FocusSpacePage() {
  return (
    <FocusSpaceLayout
    navbar={<Navbar/>}
     digits={<TimerDigits/>}
     canvas={<FocusCanvas/>}
     controls={({toggleProps})=><FocusSpaceControls toggleProps={toggleProps}/>}
     panel={({headingId,close})=><div>
      <h2 id={headingId}>Your Todos</h2>
      <button onClick={close}>X Close</button>
     </div>}
    />
  );
}