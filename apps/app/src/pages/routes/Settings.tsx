import { useState, type FormEvent } from "react";
import { Button, Checkbox, Container, Heading, Input, Label, Section, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@pomyo/ui";
import { usePomyo, usePreferences } from "../../PomyoProvider";
import type { Preferences } from "../../features/settings";

const phases = [
  ["focus", "Focus"],
  ["shortBreak", "Short break"],
  ["longBreak", "Long break"],
] as const;

type Phase = (typeof phases)[number][0];
type Edits = {
  durations?: Partial<Record<Phase, string>>;
  flow?: boolean;
  sound?: Partial<Preferences["sound"]>;
};

function durationText(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? minutes + ":" + String(remainder).padStart(2, "0") : String(minutes);
}

function parseDuration(text: string) {
  const match = /^(\d{1,4})(?::([0-5]\d))?$/.exec(text.trim());
  if (!match) return null;
  const seconds = Number(match[1]) * 60 + Number(match[2] ?? 0);
  return seconds >= 1 && seconds <= 86400 ? seconds : null;
}

export default function SettingsRoute() {
  const saved = usePreferences();
  const { settings } = usePomyo();
  const [edits, setEdits] = useState<Edits>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const sound = { ...saved.sound, ...edits.sound };
  const flow = edits.flow ?? saved.timer.flow;
  const dirty = Object.keys(edits).length > 0;


  function change(patch: Edits) {
    setEdits(previous => ({
      ...previous, ...patch,
      sound: { ...previous.sound, ...patch.sound },
      durations: { ...previous.durations, ...patch.durations },
    }));
    setNotice("");
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = settings.getSnapshot();
    const durations = { ...current.timer.durations };
    for (const [phase, label] of phases) {
      const text = edits.durations?.[phase];
      if (text === undefined) continue;
      const seconds = parseDuration(text);
      if (seconds === null) {
        setError(label + " must be between 0:01 and 1440 minutes. Use minutes or m:ss.");
        const field = event.currentTarget.elements.namedItem(phase);
        if (field instanceof HTMLInputElement) field.focus();
        return;
      }
      durations[phase] = seconds;
    }
    try {
      await settings.save({
        timer: { durations, flow: edits.flow ?? current.timer.flow },
        sound: { ...current.sound, ...edits.sound },
      });
      setEdits({});
      setError("");
      setNotice("Settings saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t save settings. Try again.");
    }
  }

  return (
    <Section aria-labelledby="settings-title" className="py-8">
      <Container >
        <Heading as="h1" id="settings-title">Settings</Heading>
        <form onSubmit={save} className="mt-8 space-y-8">
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">Timer</legend>
            <p id="duration-help" className="text-sm">
              Enter minutes or m:ss. A session already in progress keeps its duration.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {phases.map(([phase, label]) => (
                <Label key={phase} className="grid gap-1 text-sm">
                  {label}
                  <Input
                    name={phase}
                    aria-describedby="duration-help"
                    value={edits.durations?.[phase] ?? durationText(saved.timer.durations[phase])}
                    onChange={e => change({ durations: { [phase]: e.target.value } })}
                    className="w-full tabular-nums"
                  />
                </Label>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="settings-flow"
                checked={flow}
                aria-describedby="flow-help"
                onCheckedChange={checked => change({ flow: checked === true })}
              />
              <Label htmlFor="settings-flow">Flow mode</Label>
            </div>
            <p id="flow-help" className="text-sm">Start the next session after a five-second countdown.</p>
          </fieldset>

          <fieldset className="space-y-4 border-t border-current/10 pt-4">
            <legend className="pr-3 text-lg font-semibold">Sound</legend>
            <div className="flex items-center gap-2">
              <Checkbox
                id="settings-mute"
                checked={sound.muted}
                onCheckedChange={checked => change({ sound: { muted: checked === true } })}
              />
              <Label htmlFor="settings-mute">Mute completion sound</Label>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="settings-cue">Completion cue</Label>
              <Select
                value={sound.cue}
                onValueChange={cue => {
                  if (cue === "soft" || cue === "bell") change({ sound: { cue } });
                }}
              >
                <SelectTrigger id="settings-cue" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="soft">Soft</SelectItem>
                  <SelectItem value="bell">Bell</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Label className="grid gap-2">
              <span>Volume · {Math.round(sound.volume * 100)}%</span>
              <Input type="range" min="0" max="100" value={Math.round(sound.volume * 100)}
                aria-label="Completion volume" aria-valuetext={Math.round(sound.volume * 100) + "%"}
                onChange={e => change({ sound: { volume: e.target.valueAsNumber / 100 } })} />
            </Label>
          </fieldset>

          <div className="flex gap-2">
            <Button type="submit" disabled={!dirty}>Save changes</Button>
            <Button type="button" variant="ghost" disabled={!dirty} onClick={() => {
              setEdits({});
              setError("");
              setNotice("Changes discarded.");
            }}>Discard</Button>
          </div>
          <p role="status">{notice}</p>
          {error && <p role="alert">{error}</p>}
        </form>
        
      </Container>
    </Section>
  );
}
