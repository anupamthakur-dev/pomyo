import { useEffect, useRef, useState } from "react";
import { Button, Label, Radio } from "@pomyo/ui";
import { usePomyo } from "../../../PomyoProvider";
import { useTimerClient, useTimer } from "../../timer";
import { DurationWheel } from "./DurationWheel";
import { motion } from "motion/react";
import "./editor.css";
import { labels, type Draft, type Target } from "../type";

export function DurationEditor({
  draft,
  change,
  close,
}: {
  draft: Draft;
  change: (draft: Draft) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { settings, setOnce } = usePomyo();
  const client = useTimerClient();
  const [error, setError] = useState("");

  const state = useTimer();
  const idle = state.connection === "ready" && state.timer.status === "idle";

  function choose(target: Target) {
    const seconds =
      target === "session"
        ? state.timer.remainingSeconds
        : settings.getSnapshot().timer.durations[target];
    change({ target, seconds, phase: state.pomodoro.phase });
    setError("");
  }
  const minutes = Math.floor(draft.seconds / 60);
  const seconds = draft.seconds % 60;
  async function save() {
    try {
      if (draft.target === "session") {
        const current = client.getSnapshot();
        if (
          current.connection !== "ready" ||
          current.timer.status !== "idle" ||
          current.pomodoro.phase !== draft.phase
        ) {
          setError("The session changed. Select a duration target again.");
          return;
        }
        setOnce(draft.seconds);
      } else {
        const prefs = settings.getSnapshot();
        await settings.save({
          ...prefs,
          timer: {
            ...prefs.timer,
            durations: {
              ...prefs.timer.durations,
              [draft.target]: draft.seconds,
            },
          },
        });
      }
      close();
    } catch {
      setError("Couldn’t save the duration. Try again.");
    }
  }

  useEffect(() => {
    console.log("opened");
    const node = dialog.current!;
    node.showModal();

    return () => node.close();
  }, []);

  return (
    <motion.dialog
      initial={{ x: "100%" }}
      animate={{ x: "0%" }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 28, stiffness: 300 }}
      ref={dialog}
      closedby="any"
      className="duration-editor"
      data-pomyo-dial=""
      aria-labelledby="duration-title"
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="duration-title" className="text-2xl font-semibold">
        Configure durations
      </h2>
      <p className="mt-2 text-sm text-foreground-muted">
        {draft.target === "session"
          ? "Applies to this session only."
          : "Sets the usual duration for this mode."}
      </p>
      <div className="my-auto py-4 ">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <fieldset className="grid gap-1">
            <legend className="sr-only">Duration target</legend>
            {(Object.keys(labels) as Target[]).map((target) => (
              <div key={target}>
                {target === "focus" && (
                  <p className="mt-2 text-xs text-foreground-muted">
                    Saved defaults
                  </p>
                )}
                <Label className="flex items-center gap-2 py-1">
                  {/* <input
                    type="radio"
                    name="duration-target"
                    checked={draft.target === target}
                    disabled={target === "session" && !idle}
                    onChange={() => choose(target)}
                  /> */}
                  <Radio
                    name="duration-target"
                    checked={draft.target === target}
                    disabled={target === "session" && !idle}
                    onChange={() => choose(target)}
                  />
                  {labels[target]}
                </Label>
              </div>
            ))}
          </fieldset>
          <div className="flex mx-auto sm:mx-none">
            <DurationWheel
              label="Minutes"
              value={minutes}
              max={59}
              onChange={(n) =>
                change({ ...draft, seconds: Math.min(86400, n * 60 + seconds) })
              }
            />
            <DurationWheel
              label="Seconds"
              value={seconds}
              max={minutes === 59 ? 0 : 59}
              onChange={(n) => change({ ...draft, seconds: minutes * 60 + n })}
            />
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
        <div className="space-x-2">
          <Button
            variant={"ghost"}
            onClick={() =>
              change({
                ...draft,
                seconds:
                  settings.getSnapshot().timer.durations[
                    draft.target === "session"
                      ? state.pomodoro.phase
                      : draft.target
                  ],
              })
            }
          >
            Reset to default
          </Button>
          <Button
            disabled={
              !draft.seconds ||
              (draft.target === "session" &&
                (!idle || state.pomodoro.phase !== draft.phase))
            }
            onClick={save}
            title={
              draft.target === "session"
                ? "Set for this session"
                : "Save " + labels[draft.target].toLowerCase() + " default"
            }
          >
            Set time
          </Button>
        </div>
      </div>
    </motion.dialog>
  );
}
