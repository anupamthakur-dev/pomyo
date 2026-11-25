import { type ReactNode } from "react";
import { animated, useSpring } from "@react-spring/three";
import { useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";


export function FocusModelStage({ editing, children }: { editing: boolean; children: ReactNode }) {
  
  const viewport = useThree(state => state.viewport);
  const compact = useThree(state => state.size.width <= 700);
  const reduced = useReducedMotion();
  const spring = useSpring({
     y: editing ? (compact ? viewport.height * 0.1 : -0.5):0,
     scale: editing ? (compact ? 1.35 : 1.75) : 1,
    immediate: Boolean(reduced),
    config: { tension: 200, friction: 28 },
  });
  return <animated.group  position-y={spring.y} scale={spring.scale} >{children}</animated.group>;
}
