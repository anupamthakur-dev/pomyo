import type { ComponentType } from "react";
import { useTimer } from "../timer";
import Tomato from "./models/tomato/TomatoModel";
import { usePomyoDial } from "../pomyo-dial";

export interface TimerModelProps {
  remainingSeconds: number;
  openPomyoDial?:()=>void
}

export function FocusModel({
  model: Model = Tomato,
  previewSeconds,
}: {
  previewSeconds?: number;
  model?: ComponentType<TimerModelProps>;
}) {
  const { timer } = useTimer();
  const {open} = usePomyoDial();
  return <Model remainingSeconds={previewSeconds ?? timer.remainingSeconds} openPomyoDial={open} />;
}
