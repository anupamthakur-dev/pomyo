import { animate } from "motion";
import type { PerspectiveCamera } from "three";

import { cameraPresets } from "./cameraPresets";
import type {
  CameraPosition,
  CameraPresetName,
} from "./camera.types";

export class CameraController {
  private camera: PerspectiveCamera | null = null;

  private animation: { stop: () => void } | null = null;

  connect(camera: PerspectiveCamera) {
    this.camera = camera;

    return () => {
      if (this.camera !== camera) return;

      this.animation?.stop();
      this.animation = null;
      this.camera = null;
    };
  }

  moveTo(presetName: CameraPresetName) {
    const preset = cameraPresets[presetName];

    this.moveToPosition(preset.position, preset.transition);
  }

  moveToPosition(
    position: CameraPosition,
    transition = { mass: 1, stiffness: 90, damping: 18 },
  ) {
    const camera = this.camera;

    if (!camera) return;

    // Stop any previous camera animation.
    this.animation?.stop();

    this.animation = animate(
      {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
      },
      {
        x: position[0],
        y: position[1],
        z: position[2],
      },
      {
        type: "spring",
        ...transition,

        onUpdate: ({ x, y, z }) => {
          camera.position.set(x, y, z);
        },
      },
    );
  }
}