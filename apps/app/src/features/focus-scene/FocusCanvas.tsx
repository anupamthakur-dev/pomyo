import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { FocusCamera } from "./FocusCamera";
import { FocusLighting } from "./FocusLighting";
import { FocusModel } from "./FocusModel";

export function FocusCanvas() {
  return (
    <div className="absolute top-0 left-0 -z-10 h-full min-h-0 w-full">
      <Canvas>
        <FocusCamera />
        <FocusLighting />
        <FocusModel/>
      </Canvas>
    </div>
  );
}