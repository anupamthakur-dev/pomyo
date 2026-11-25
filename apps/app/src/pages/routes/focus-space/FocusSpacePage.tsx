import "./style.css";
import Navbar from "../../../components/navbar/Navbar";
import { FocusCanvas } from "../../../features/focus-scene";
import { TimerDigits } from "./components/TimerDigit";
import { FocusSpaceLayout } from "../../layouts/FocusSpaceLayout";
import FocusSpaceControls from "./components/FocusSpaceControls";
import {Button
} from "@pomyo/ui";
import { XIcon } from "@phosphor-icons/react";
import { DurationEditor,usePomyoDial } from "../../../features/pomyo-dial";
import TodoPanel from "./components/TodoPanel";
import { AnimatePresence } from "motion/react";

export function FocusSpacePage() {
  const {draft,open,change,close} = usePomyoDial();
  return (
    <>
      <FocusSpaceLayout
        isPomyoDialOpen={draft !== null}
        navbar={<Navbar openPomyoDial={open} />}
        digits={
          <TimerDigits/>
        }
        canvas={<FocusCanvas previewSeconds={draft?.seconds} />}
        controls={({ toggleProps }) => (
          <FocusSpaceControls toggleProps={toggleProps} />
        )}
        panel={({ headingId, close }) => (
          <>
            {" "}
            <div className="flex justify-end">
              {" "}
              <Button
                variant={"ghost"}
                aria-label="close panel"
                leftIcon={<XIcon size={"1.25rem"} weight="bold" />}
                onClick={close}
              >
                Close
              </Button>{" "}
            </div>{" "}
            <TodoPanel headingId={headingId} />{" "}
          </>
        )}
      />
      <AnimatePresence>
        {draft && (
          <DurationEditor draft={draft} change={change} close={close} />
        )}
      </AnimatePresence>
    </>
  );
}
