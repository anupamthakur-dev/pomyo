export const labels = {
  session: "This session only",
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
};

export type Target = keyof typeof labels;

export type Draft = {
  target: Target;
  seconds: number;
  phase: Exclude<Target, "session">;
};