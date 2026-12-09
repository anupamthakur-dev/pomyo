import { PerspectiveCamera } from "@react-three/drei";
import { useEffect, useRef } from "react";
import type { PerspectiveCamera as ThreePerspectiveCamera } from "three";
import { pomyoCamera } from "./camera";


export function FocusCamera() {
  const cameraRef = useRef<ThreePerspectiveCamera>(null);

  useEffect(() => {
    const camera = cameraRef.current;

    if (!camera) return;

    return pomyoCamera.connect(camera);
  }, []);

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      fov={60}
      position={[0, 0, 5]}
    />
  );
}