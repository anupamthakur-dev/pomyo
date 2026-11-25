import { memo, useEffect, useLayoutEffect, useRef } from "react";
import { useSpring } from "@react-spring/three";
import { useThree } from "@react-three/fiber";
import { Box3, Group, Vector3 } from "three";
import type { TimerModelProps } from "../../FocusModel";
import { useTomatoStore } from "../../../../store/tomato.store";
import { INITIAL_Y, SEPERATE_Y } from "../../../../uitls/defaultVal";
import { secondsToRadians } from "../../../../uitls/helper";

function Tomato({ remainingSeconds,openPomyoDial }: TimerModelProps) {
  const model = useTomatoStore(state => state.model);
  const base = model?.tomato_bottom;
  const dial = model?.tomato_top;

  const rootRef = useRef<Group>(null);
  const dialReady = useRef(false);
  const latestSeconds = useRef(remainingSeconds);
  const getScene = useThree(state => state.get);

  const [, api] = useSpring(() => ({
    dropY: 0,
    lidY: INITIAL_Y,
    angle: 0,
  }));

  // Timer ticks during the entrance update the target without restarting it.
  useLayoutEffect(() => {
    latestSeconds.current = remainingSeconds;
  }, [remainingSeconds]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !base || !dial) return;

    let cancelled = false;
    dialReady.current = false;

    // Measure the assembled tomato at its final position.
    root.position.y = 0;
    dial.position.y = INITIAL_Y;
    dial.rotation.z = 0;
    root.updateWorldMatrix(true, true);

    const { camera, viewport, size, invalidate } = getScene();
    const center = root.getWorldPosition(new Vector3());
    const frame = viewport.getCurrentViewport(camera, center, size);
    const bounds = new Box3().setFromObject(root);
    const distanceBelowOrigin = Math.max(0, center.y - bounds.min.y);
    const startY = frame.height / 2 + distanceBelowOrigin + frame.height * 0.15;

    root.position.y = startY;
    api.set({ dropY: startY, lidY: INITIAL_Y, angle: 0 });
    invalidate();

    async function playEntrance() {
      // SpringRef.start returns one promise per controller.
      await Promise.all(api.start({
        dropY: 0,
        config: { mass: 1.2, tension: 165, friction: 14 },
        onChange: ({ value }) => {
          root!.position.y = value.dropY;
          invalidate();
        },
      }));

      if (cancelled) return;

      await Promise.all(api.start({
        lidY: SEPERATE_Y,
        config: { mass: 1, tension: 180, friction: 24 },
        onChange: ({ value }) => {
          dial!.position.y = value.lidY;
          invalidate();
        },
      }));

      if (cancelled) return;

      // From here, each tick can retarget the same rotation spring.
      dialReady.current = true;
      api.start({
        angle: secondsToRadians(latestSeconds.current),
        config: { tension: 170, friction: 26 },
        onChange: ({ value }) => {
          dial!.rotation.z = value.angle;
          invalidate();
        },
      });
    }

    void playEntrance();

    return () => {
      cancelled = true;
      dialReady.current = false;
      api.stop(true);
    };
  }, [api, base, dial, getScene]);

  useEffect(() => {
    if (!dial || !dialReady.current) return;

    const { invalidate } = getScene();

    api.start({
      angle: secondsToRadians(remainingSeconds),
      config: { tension: 170, friction: 26 },
      onChange: ({ value }) => {
        dial.rotation.z = value.angle;
        invalidate();
      },
    });
  }, [api, dial, remainingSeconds, getScene]);

  if (!base || !dial) return null;

  return (
    <group ref={rootRef} rotation-y={Math.PI / -2} rotation-x={Math.PI / 15} onClick={openPomyoDial}>
      <primitive object={base} />
      <primitive object={dial} />
  
    </group>
  );
}

export default memo(Tomato);