import { GearSixIcon, SquaresFourIcon, TimerIcon } from "@phosphor-icons/react";

export const mainNavItems = [
  {
    to: "/",
    label: "Focuspace",
    mobileLabel: "Focus",
    end: true,
    Icon: TimerIcon,
  },
  {
    to: "/workspace",
    label: "Workspace",
    Icon: SquaresFourIcon,
  },
] as const;

export const utilityNavItems = [
  { type:"route",
    to: "/settings",
    label: "Settings",
    Icon: GearSixIcon,
  },
  
] as const;