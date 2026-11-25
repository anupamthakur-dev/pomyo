import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useSpring } from "@react-spring/three";
import { useReducedMotion } from "motion/react";
import { PerspectiveCamera } from "three";

export function DurationCameraFraming({ editing }: { editing: boolean }) {
  const camera = useThree(state => state.camera);
  const { width, height } = useThree(state => state.size);
  const invalidate = useThree(state => state.invalidate);
  const reducedMotion = useReducedMotion();

  const [spring, api] = useSpring(() => ({ offset: 0 }));

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || width <= 0 || height <= 0) {
      return;
    }

    function applyOffset(fraction: number) {
      if (!(camera instanceof PerspectiveCamera)) return;

      if (fraction === 0) {
        camera.clearViewOffset();
      } else {
        camera.setViewOffset(
          width,
          height,
          width * fraction,
          0,
          width,
          height,
        );
      }

      invalidate();
    }

    // Reapply the current framing immediately if the canvas resized.
    applyOffset(spring.offset.get());

    api.start({
      offset: editing && width > 700 ? 0.25 : 0,
      immediate: Boolean(reducedMotion),
      config: { tension: 200, friction: 28 },
      onChange: ({ value }) => applyOffset(value.offset),
    });

    return () => {
      api.stop();
      camera.clearViewOffset();
      invalidate();
    };
  }, [api, camera, editing, height, invalidate, reducedMotion, spring.offset, width]);

  return null;
}