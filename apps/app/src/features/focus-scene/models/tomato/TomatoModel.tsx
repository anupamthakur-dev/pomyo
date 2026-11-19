// // models/tomato/TomatoModel.tsx
// import { useEffect } from "react";
// import { a, useSpring } from "@react-spring/three";

// // Adjust these paths to your existing Pomyo files.
// import { useSettingsStore } from "@/store/settings.store";
// import { useTomatoStore } from "@/store/tomato.store";
// import { INITIAL_Y } from "@/uitls/defaultVal";

// export default function TomatoModel() {
//   const model = useTomatoStore((state) => state.model);
//   const animationController = useTomatoStore(
//     (state) => state.animationController,
//   );
//   const attachModelPlugin = useTomatoStore((state) => state.attachModelPlugin);
//   const detachModelPlugin = useTomatoStore((state) => state.detachModelPlugin);

//   const [springs, api] = useSpring(() => ({
//     positionY: INITIAL_Y,
//     rotationZ: 0,
//     config: { tension: 60, friction: 16 },
//   }));

//   useEffect(() => {
//     if (!model || !animationController) return;

//     const { focusTime } = useSettingsStore.getState().settings;

//     animationController.setAnimationApi(api);
//     animationController.introSeperateAndRotate(focusTime);
//     attachModelPlugin();

//     return () => {
//       animationController.setAnimationApi(null);
//       animationController.isIntroDone = false;
//       detachModelPlugin();
//     };
//   }, [
//     model,
//     animationController,
//     api,
//     attachModelPlugin,
//     detachModelPlugin,
//   ]);

//   if (!model) return null;

//   return (
//     <group>
//       <primitive object={model.tomato_bottom} />

//       <a.primitive
//         object={model.tomato_top}
//         position-y={springs.positionY}
//         rotation-z={springs.rotationZ}
//       />
//     </group>
//   );
// }