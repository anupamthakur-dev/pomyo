import type { CameraPreset, CameraPresetName } from "./camera.types";

export const cameraPresets: Record<CameraPresetName, CameraPreset> = {
  overview: {
    position: [0, 0, 5],
    transition: {
      mass: 1,
      stiffness: 90,
      damping: 18,
    },
  },

  close: {
    position: [0, 0.2, 2],
    transition: {
      mass: 1,
      stiffness: 90,
      damping: 18,
    },
  },

  wide: {
    position: [0, 0.2, 5],
    transition: {
      mass: 1,
      stiffness: 90,
      damping: 18,
    },
  },
};