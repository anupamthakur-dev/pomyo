import { NavAnchor } from "@pomyo/ui";
import { NavLink, useLocation } from "react-router";
import { useTimer } from "../../features/timer";
import {AnimatePresence, motion} from "motion/react";

export default function FocuspaceNavlink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
      const location = useLocation();
      const { timer, connection } = useTimer();
      const minutes = Math.floor(timer.remainingSeconds / 60);
      const seconds = timer.remainingSeconds % 60;
      const ready = connection === "ready" && timer.status==="running" && location.pathname !== "/";
    
      const display = ready ? String(minutes).padStart(2,"0") + ":" + String(seconds).padStart(2,"0") : "--:--";
  return (
    <NavAnchor
      as={NavLink}
      to={href}
      end={href === "/"}
      className="text-foreground-muted"
    >
      <span>{label}</span>
      <AnimatePresence mode="sync">
  {ready && (
    <motion.span
      key="focus-timer"
      className="inline-block text-xl text-center font-timer font-bold leading-timer tracking-timer text-primary tabular-nums bg-surface overflow-hidden rounded-pill px-4 py-1"
      initial={{ width: 0, opacity: 0 }}
      animate={{ width: "auto", opacity: 1 }}
      exit={{ width: 0, opacity: 0 }}
      transition={{
        width: { duration: 0.3, ease: "easeInOut" },
        opacity: { duration: 0.2 },
      }}
    >
      {display}
    </motion.span>
  )}
</AnimatePresence>
    </NavAnchor>
  );
}
