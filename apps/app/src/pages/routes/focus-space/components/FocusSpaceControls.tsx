import TimerActions from "./TimerActions";
import TodoIndicator from "./TodoIndicator";
import { FocusModeSwitcher } from "./FocusModeSwitcher";

export type FocusSpaceControlsProps = {
  toggleProps: {
    "aria-controls": string;
    "aria-expanded": boolean;
    onClick: () => void;
  };
};

export default function FocusSpaceControls({
  toggleProps,
}: FocusSpaceControlsProps) {

  return (
    <div className="flex flex-col gap-12">
      <FocusModeSwitcher/>
      <TimerActions />
      <TodoIndicator toggleProps={toggleProps} />
    </div>
  );
}
