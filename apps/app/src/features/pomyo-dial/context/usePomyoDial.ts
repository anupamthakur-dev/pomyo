"use client";

import { useContext } from "react";
import { PomyoDialContext } from "./PomyoDialProvider";

export function usePomyoDial() {
  const context = useContext(PomyoDialContext);

  if (!context) {
    throw new Error(
      "usePomyoDial must be used within PomyoDialProvider",
    );
  }

  return context;
}