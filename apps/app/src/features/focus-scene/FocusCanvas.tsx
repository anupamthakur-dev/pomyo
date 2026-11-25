import { Canvas } from "@react-three/fiber";
import { FocusCamera } from "./FocusCamera";
import { FocusLighting } from "./FocusLighting";
import { FocusModel } from "./FocusModel";

import { FocusModelStage } from "./FocusModelStage";
import { DurationCameraFraming } from "./DurationCameraFraming";

export function FocusCanvas({ previewSeconds }: { previewSeconds?: number }) {
  const editing = previewSeconds !== undefined;
  return (
    <div className="absolute top-0 left-0 -z-10 h-full min-h-0 w-full">
      <Canvas>
        <FocusCamera />
          <DurationCameraFraming editing={editing} />
        <FocusLighting />
        <FocusModelStage editing={previewSeconds !== undefined}><FocusModel previewSeconds={previewSeconds}  /></FocusModelStage>
      </Canvas>
    </div>
  );
}