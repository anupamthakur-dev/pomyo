import {
  Card,
  CardContent,
  CardFooter,
} from "@pomyo/ui";
import { motion } from "motion/react";
import { usePomyo } from "../../../../../../PomyoProvider";
import { formatFocusTime } from "../../../../../../libs/utils";
import { useSyncExternalStore } from "react";

export function TotalFocusTime() {
  const { history } = usePomyo();
  useSyncExternalStore(history.subscribe, history.getSnapshot);

  const allFocusHistory = history
    .getAll()
    .filter((record) => record.mode === "focus");

  const totalFocusTime = allFocusHistory.reduce((acc, curr) => {
    return (acc = acc + curr.elapsedMs);
  }, 0);

  const {minutes,hours} = formatFocusTime(totalFocusTime);

  return (
    <motion.div className="grow-1 min-w-xs"
    key={"stats-total-focus"}
        layout
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 12 }}
        transition={{ duration: 0.25 }}
    >
  <Card className="h-full ">
        <CardContent>
          <div className="leading-timer font-timer font-bold text-title">
           {hours !==0 && <span className="text-primary">{hours}<span className="text-foreground-muted text-heading">h</span></span>}
           {minutes && <span className="text-primary">{minutes}<span className="text-foreground-muted text-heading">m</span></span>}
          </div>
        </CardContent>
        <CardFooter>Today's Focus time</CardFooter>
      </Card>
    </motion.div>
  );
}

export function TotalSessions() {
  const { history } = usePomyo();
  useSyncExternalStore(history.subscribe, history.getSnapshot);

  const allFocusHistory = history
    .getAll()
    .filter((record) => record.mode === "focus" && (record.status==="completed"));

  return (
    <motion.div className="grow-1 min-w-xs"
      key={"stats-total-sessions"}
        layout
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 12 }}
        transition={{ duration: 0.25 }}
    >
      <Card className="h-full ">
        <CardContent>
          <div className="leading-timer font-timer font-bold text-title">
            <div>{allFocusHistory.length ?? 0}</div>
          </div>
        </CardContent>
        <CardFooter>Today's Completed sessions</CardFooter>
      </Card>
    </motion.div>
  );
}
