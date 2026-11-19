import { useEffect, useState } from "react";

const coarsePointerQuery = "(pointer: coarse)";

export function FocusLighting() {
  const [hasCoarsePointer, setHasCoarsePointer] = useState(
    () => window.matchMedia(coarsePointerQuery).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(coarsePointerQuery);
    const update = () => setHasCoarsePointer(query.matches);

    query.addEventListener("change", update);
    update();

    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <>
      <directionalLight
        position={[10, 10, 10]}
        color="#ffffff"
        intensity={hasCoarsePointer ? 1.2 : 0.7}
      />
      <directionalLight
        position={[-10, 5, 5]}
        color="#ffeedd"
        intensity={hasCoarsePointer ? 1.2 : 0.7}
      />
      <directionalLight
        position={[0, 15, -10]}
        color="#80aaff"
        intensity={hasCoarsePointer ? 1.5 : 1}
      />
      <pointLight
        position={[0, -5, 0]}
        color="#ffccaa"
        intensity={hasCoarsePointer ? 1.5 : 0.7}
      />
      <pointLight
        position={[0, 0, 5]}
        color="#ffffff"
        intensity={hasCoarsePointer ? 7 : 6}
      />
      <hemisphereLight
        color="#cceeff"
        groundColor="#c0c0c0"
        intensity={hasCoarsePointer ? 1.5 : 1}
      />
      <ambientLight intensity={hasCoarsePointer ? 1.2 : 0.7} />
    </>
  );
}