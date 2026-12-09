import { useId, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type FocusSpaceLayoutProps = {
  isPomyoDialOpen?:boolean;
  navbar: ReactNode;
  digits: ReactNode;
  canvas: ReactNode;
  controls: (props: {
    toggleProps: {
      "aria-controls": string;
      "aria-expanded": boolean;
      onClick: () => void;
    };
  }) => ReactNode;
  panel: (props: {
    headingId: string;
    close: () => void;
  }) => ReactNode;
};

export function FocusSpaceLayout({
  navbar,
  digits,
  canvas,
  controls,
  panel,
  isPomyoDialOpen
}: FocusSpaceLayoutProps) {
  const [isPanelOpen, setPanelOpen] = useState(false);
  const panelId = useId();
  const headingId = `${panelId}-heading`;
  const reduceMotion = useReducedMotion();

  const closePanel = () => setPanelOpen(false);

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-surface" data-pomyo-dial-open={isPomyoDialOpen}>
      <motion.section
        aria-label="Focus space"
        initial={false}
        animate={{
          height: isPanelOpen ? "40dvh" : "100dvh",
          marginTop: isPanelOpen ? 16 : 0,
          marginInline: isPanelOpen ? 16 : 0,
          borderRadius: isPanelOpen ? 16 : 0,
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.6,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative isolate shrink-0 overflow-hidden bg-background"
      >
        <div inert={isPanelOpen} className="flex h-dvh flex-col">
          <div className="relative z-30 shrink-0" data-focus-chrome>{navbar}</div>

          <div className="relative min-h-0 flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-[7%] z-0 select-none sm:top-[4%]" data-focus-chrome>
              {digits}
            </div>

            <div className="absolute inset-0 z-10  select-none">{canvas}</div>

            <div className="pointer-events-none absolute inset-x-0 bottom-[7%] z-20 flex justify-center px-4" data-focus-chrome>
              <div className="pointer-events-auto">
                {controls({
                  toggleProps: {
                    "aria-controls": panelId,
                    "aria-expanded": isPanelOpen,
                    onClick: () => setPanelOpen(true),
                  },
                })}
              </div>
            </div>
          </div>
        </div>

        {isPanelOpen && (
          <button
            type="button"
            aria-label="Return to Focus Space"
            aria-controls={panelId}
            onClick={closePanel}
            className="absolute inset-0 z-40 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-(--pomyo-focus-ring)"
          />
        )}
        {isPanelOpen && <div className="absolute bottom-2 right-4 text-foreground-muted pointer-events-none select-none" aria-hidden>Click to close</div>}
      </motion.section>

      <section
        id={panelId}
        aria-labelledby={headingId}
        hidden={!isPanelOpen}
        className="min-h-0 flex-1 overflow-y-auto bg-surface "
      >
       
        {panel({ headingId, close: closePanel })}
      </section>
    </main>
  );
}