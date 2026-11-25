import {
  CaretDownIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
} from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@pomyo/ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTheme } from "../providers/ThemeProvider";
import type { THEME } from "../type";



const themeOptions = {
  light: { label: "Light", Icon: SunIcon },
  dark: { label: "Dark", Icon: MoonIcon },
  system: { label: "System", Icon: MonitorIcon },
} as const;

const blurred = { opacity: 0, filter: "blur(4px)" };
const clear = { opacity: 1, filter: "blur(0px)" };

export function ThemeToggler() {
  const { theme, setTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const { label, Icon } = themeOptions[theme];

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Change theme. Current preference: ${label}`}
          className="group inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm"
        >
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              key={theme}
              aria-hidden="true"
              initial={reduceMotion ? false : blurred}
              animate={clear}
              exit={reduceMotion ? clear : blurred}
              transition={{
                duration: reduceMotion ? 0 : 0.12,
                ease: "easeInOut",
              }}
              className="inline-flex items-center gap-2"
            >
              <span >{label}</span>
              <Icon size={16} weight="fill" />
            </motion.span>
          </AnimatePresence>

          <CaretDownIcon
            size={12}
            aria-hidden="true"
            className="text-foreground-muted motion-safe:transition-transform group-data-[state=open]:rotate-180"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        data-theme-menu
        className="min-w-36"
      >
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value: THEME) => {
            if (value === "light" || value === "dark" || value === "system") {
              setTheme(value);
            }
          }}
        >
          {Object.entries(themeOptions).map(([value, { label, Icon }]) => (
            <DropdownMenuRadioItem key={value} value={value} className="gap-2">
              <Icon size={16} aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}




export function ThemeSegmentedControl() {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Appearance"
      className="w-full inline-flex items-center gap-1 rounded-button border border-border p-1"
    >
      {Object.entries(themeOptions).map(([value, { label, Icon }])=> {
        const isSelected = theme === value;

        return (
          <button
            key={value}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={isSelected}
            onClick={() => setTheme(value as THEME)}
            className={[
              "inline-flex px-2 py-1 min-w-11 shrink-0 cursor-pointer items-center",
              "justify-center gap-2 rounded-sm text-sm font-medium",
              "motion-safe:transition-colors",
              "hover:bg-(--pomyo-surface-muted) text-foreground",
              "focus-visible:outline-2 focus-visible:outline-offset-2",
              "focus-visible:outline-(--pomyo-focus-ring)",
              isSelected
                ? "bg-(--pomyo-surface-muted) px-3 text-foreground"
                : "text-foreground-muted hover:text-foreground",
            ].join(" ")}
          >
            {isSelected && <span>{label}</span>}

            <Icon
              size={20}
              weight={isSelected ? "fill" : "regular"}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}