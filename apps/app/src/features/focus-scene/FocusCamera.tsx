import { PerspectiveCamera } from "@react-three/drei";
import { animated, useSpring } from "@react-spring/three";
import { useEffect, useRef } from "react";
import type { PerspectiveCamera as ThreePerspectiveCamera } from "three";
import { pomyoCamera } from "../../core/controllers";

const AnimatedCamera = animated(PerspectiveCamera);

export function FocusCamera() {
  const cameraRef = useRef<ThreePerspectiveCamera>(null);

  const [spring, api] = useSpring(() => ({
    position: [0, 0, 5] as [number, number, number],
    lookAtX: 0,
    lookAtY: 0,
    lookAtz: 0,
    config: { mass: 1, tension: 90, friction: 18 },
  }));

  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;

    pomyoCamera.setCamera(camera);
    pomyoCamera.setApi(api);
  }, [api]);

  return (
    <AnimatedCamera
      ref={cameraRef}
      makeDefault
      fov={60}
      position={spring.position}
    />
  );
}