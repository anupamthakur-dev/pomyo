"use client";

import { useSyncExternalStore } from "react";
import { Toaster as SonnerToaster, type ToasterProps } from "sonner";

export { toast } from "sonner";

const compactQuery = "(max-width: 600px)";

function subscribeCompact(update: () => void) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

export function Toaster(props: ToasterProps) {
  const compact = useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(compactQuery).matches,
    () => false,
  );

  return (
    <SonnerToaster
      closeButton
      position={compact ? "top-center" : "top-right"}
      containerAriaLabel="Pomyo notifications"
      toastOptions={{
        style: {
          background: "var(--pomyo-surface)",
          color: "var(--pomyo-foreground)",
          borderColor: "var(--pomyo-border)",
          fontFamily: "var(--pomyo-font-body)",
        },
        descriptionClassName: "text-foreground-muted!",
      }}
      {...props}
    />
  );
}
