import { Fragment, useEffect, useRef, useState } from "react";
import { GearSixIcon, TextAlignRightIcon } from "@phosphor-icons/react";
import { NavAnchor, Separator } from "@pomyo/ui";
import { NavLink } from "react-router";
import {ThemeSegmentedControl, ThemeToggler} from "../ThemeToggler";
import { mainNavItems, utilityNavItems } from "./navbar-items";

export default function Navbar() {
  return (
    <header className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-8">
      <span className="text-lg font-semibold">Pomyo</span>

      <nav aria-label="Main navigation" className="flex items-center gap-1">
        {mainNavItems.map(({ to, label }, index) => (
          <Fragment key={to}>
            {index > 0 && (
              <span aria-hidden="true" className="text-foreground-muted">
                /
              </span>
            )}

            <NavAnchor as={NavLink} to={to} end={to === "/"}>
              {label}
            </NavAnchor>
          </Fragment>
        ))}
      </nav>

      <div className="hidden items-center gap-2 md:flex">
        <ThemeToggler />
        {utilityNavItems.map(({ to, label, Icon }) => (
          <NavAnchor
            key={to}
            as={NavLink}
            to={to}
            icon={<Icon size={20} weight="fill" />}
            className="w-full justify-start"
          >
            {label}
          </NavAnchor>
        ))}
      </div>

      <MobileMenu />
    </header>
  );
}

function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closeMenu = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      const menu = menuRef.current;

      if (
        menu &&
        event.target instanceof Node &&
        !menu.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", handleOutsideClick);
  }, [isOpen]);

  return (
    <div
      ref={menuRef}
      className="relative md:hidden"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label="More options"
        aria-expanded={isOpen}
        aria-controls="mobile-options"
        onClick={() => setIsOpen((open) => !open)}
        className="flex size-11 items-center justify-center text-foreground-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--pomyo-focus-ring)"
      >
        <TextAlignRightIcon size={24} weight="bold" aria-hidden="true" />
      </button>

      <div
        id="mobile-options"
        hidden={!isOpen}
        className="absolute right-0 top-full z-30 mt-2 min-w-56 rounded-panel border border-border bg-surface p-2 shadow-md space-y-2"
      >
        {utilityNavItems.map(({ to, label, Icon }) => (
          <NavAnchor
            key={to}
            as={NavLink}
            to={to}
            icon={<Icon size={20} weight="fill" />}
            className="w-full justify-start hover:bg-surface-muted rounded-lg p-2"
            onClick={closeMenu}
          >
            {label}
          </NavAnchor>
        ))}

      
  <div className="px-2">
          <span className="text-xs text-foreground-muted">Theme</span>
        <div className="mt-1 flex min-h-11 items-center justify-between gap-3">
        <ThemeSegmentedControl/>
        </div>
        </div>
      </div>
    </div>
  );
}
