export type CameraPosition = [number, number, number];

export type CameraPresetName =
  | "overview"
  | "close"
  | "wide";

export interface CameraTransition {
  mass: number;
  stiffness: number;
  damping: number;
}

export interface CameraPreset {
  position: CameraPosition;
  transition: CameraTransition;
}