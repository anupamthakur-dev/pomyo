import { Fragment, useEffect, useRef, useState } from "react";
import {
  GearSixIcon,
  TextAlignRightIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  NavAnchor,
} from "@pomyo/ui";
import { NavLink } from "react-router";
import { ThemeSegmentedControl, ThemeToggler } from "../ThemeToggler";
import { mainNavItems, utilityNavItems } from "./navbar-items";
import FocuspaceNavlink from "./FocuspaceNavlink";
import { useAuth } from "../../features/auth";

interface UtilityNavItemsProps {
  content: React.ReactNode;
}

function UtilityNavItems({ content }: UtilityNavItemsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Quick settings"
        onFocus={(e) => {
          opener.current = e.currentTarget;
        }}
        className="p-2"
      >
        <GearSixIcon size={22} />
      </DropdownMenuTrigger>
      {content}
    </DropdownMenu>
  );
}

export default function Navbar({
  openPomyoDial,
}: {
  openPomyoDial?: () => void;
}) {
  return (
    <header  className="sticky top-0 z-50 flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-8 bg-background/70 backdrop-blur-lg">
      <span className="text-lg font-semibold">Pomyo</span>

      <nav aria-label="Main navigation" className="flex items-center gap-1">
        {mainNavItems.map(({ to, label }, index) => (
          <Fragment key={to}>
            {index > 0 && (
              <span aria-hidden="true" className="text-foreground-muted">
                /
              </span>
            )}
            {to === "/" ? (
              <FocuspaceNavlink href={to} label={label} />
            ) : (
              <NavAnchor as={NavLink} to={to} className="text-foreground-muted">
                {label}
              </NavAnchor>
            )}
          </Fragment>
        ))}
      </nav>

      <div className="hidden items-center gap-2 md:flex">
        <ThemeToggler />
        <AuthNavControl />
        <UtilityNavItems
          content={
            <DropdownMenuContent align="end" className="min-w-48">
              <DropdownMenuItem onSelect={openPomyoDial} asChild>
                <Button
                  variant={"ghost"}
                  leftIcon={<TimerIcon size={24} weight="bold" />}
                  className="w-full justify-start font-normal "
                >
                  Set time…
                </Button>
              </DropdownMenuItem>
              {utilityNavItems.map(({ type, to, label, Icon }) => {
                if (type === "route") {
                  return (
                    <DropdownMenuItem asChild>
                      <NavAnchor
                      as={NavLink}
                        to={to}
                        iconPosition="start"
                        icon={<Icon size={24} weight="bold" />}
                        className="justify-start"
                      >
                        {label}
                      </NavAnchor>
                    </DropdownMenuItem>
                  );
                }
              })}
            </DropdownMenuContent>
          }
        />
      </div>

      <div className="flex items-center gap-2 md:hidden">
        <AuthNavControl />
        <MobileMenu />
      </div>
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
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Quick settings"
        onFocus={(e) => {
          opener.current = e.currentTarget;
        }}
        className="p-2"
      >
        <TextAlignRightIcon size={24} weight="bold" aria-hidden="true" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        {/* Navigation */}
        <DropdownMenuGroup>
          {utilityNavItems.map(({ type, to, label, Icon }) => {
            if (type !== "route") return null;

            return (
              <DropdownMenuItem key={to} asChild>
                <NavAnchor
                  href={to}
                  iconPosition="start"
                  icon={<Icon size={24} weight="bold" />}
                  className="justify-start"
                >
                  {label}
                </NavAnchor>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        {/* Theme */}
        <DropdownMenuLabel>Theme</DropdownMenuLabel>

        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={(e) => e.preventDefault()}
            className="data-highlighted:bg-transparent"
          >
            <ThemeSegmentedControl />
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
    // <div
    //   ref={menuRef}
    //   className="relative md:hidden"
    //   onKeyDown={(event) => {
    //     if (event.key === "Escape" && isOpen) {
    //       event.stopPropagation();
    //       setIsOpen(false);
    //       triggerRef.current?.focus();
    //     }
    //   }}
    // >
    //   <button
    //     ref={triggerRef}
    //     type="button"
    //     aria-label="More options"
    //     aria-expanded={isOpen}
    //     aria-controls="mobile-options"
    //     onClick={() => setIsOpen((open) => !open)}
    //     className="flex size-11 items-center justify-center text-foreground-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--pomyo-focus-ring)"
    //   >
    //     <TextAlignRightIcon size={24} weight="bold" aria-hidden="true" />
    //   </button>

    //   <div
    //     id="mobile-options"
    //     hidden={!isOpen}
    //     className="absolute right-0 top-full z-30 mt-2 min-w-56 rounded-panel border border-border bg-surface p-2 shadow-md space-y-2"
    //   >
    //     {quickSettings ??
    //       utilityNavItems.map(({ to, label, Icon }) => (
    //         <NavAnchor
    //           key={to}
    //           as={NavLink}
    //           to={to}
    //           icon={<Icon size={20} weight="fill" />}
    //           className="w-full justify-start hover:bg-surface-muted rounded-lg p-2"
    //           onClick={closeMenu}
    //         >
    //           {label}
    //         </NavAnchor>
    //       ))}

    //     <div className="px-2">
    //       <span className="text-xs text-foreground-muted">Theme</span>
    //       <div className="mt-1 flex min-h-11 items-center justify-between gap-3">
    //         <ThemeSegmentedControl />
    //       </div>
    //     </div>
    //   </div>
    // </div>
  );
}


function AuthNavControl() {
  const { user, isLoading, signOut } = useAuth();
  const [error, setError] = useState("");

  if (isLoading) return null;

  if (!user) {
    return (
      <NavLink
        to="/auth"
        className="rounded-lg px-3 py-2 text-sm font-medium text-foreground-muted transition hover:bg-current/5 hover:text-foreground"
      >
        Sign in
      </NavLink>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden max-w-36 truncate text-xs text-foreground-muted lg:inline" title={user.email ?? "Signed in"}>
        {user.email ?? "Account"}
      </span>
      <button
        type="button"
        onClick={() => {
          setError("");
          void signOut().catch(() => setError("Could not sign out. Try again."));
        }}
        className="rounded-lg px-3 py-2 text-sm font-medium text-foreground-muted transition hover:bg-current/5 hover:text-foreground"
      >
        Sign out
      </button>
      {error && <span role="alert" className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
