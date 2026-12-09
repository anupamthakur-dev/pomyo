import { Badge, Heading, Section, Separator } from "@pomyo/ui";
import { useSessionHistory } from "../../../../../features/todos/hooks/useSessionHistory";
import type { SessionRecord } from "../../../../../features/timer/engine/types";
import {
  formatFocusTime,
  getTime,
  groupByDate,
} from "../../../../../libs/utils";
import { usePomyo } from "../../../../../PomyoProvider";

import type { Todo } from "../../../../../features/todos/collection";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { BrainIcon, CoffeeIcon, DotOutlineIcon} from "@phosphor-icons/react";
import { Fragment } from "react/jsx-runtime";

export function History() {
  const sessionRecord = useSessionHistory();
  const { todos } = usePomyo();

  const getTodo = (id: string) =>
    todos.getSnapshot().find((item) => item.id === id);

  const groupedByDateSessions = groupByDate(sessionRecord, "startedAt");

  return (
    <Section spacing="sm" className="space-y-2">
      <Heading as="h2">Your Session activity</Heading>

      <div className="grid gap-4">
        <AnimatePresence mode="popLayout">
          {Array.from(groupedByDateSessions.entries()).map(
            ([date, { items: records }]) => (
              <motion.div
                key={date}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <h3 className="text-foreground-muted text-sm">{date}</h3>

                <motion.ul layout className="grid gap-3 py-4">
                  <AnimatePresence mode="popLayout">
                    {records.map((record,index) => (
                      <Fragment>
                      {
                        index===0 || index=== records.length ? "" : <Separator className="opacity-50"/>
                      }
                      <Record
                        key={record.sessionId}
                        record={record}
                        todo={getTodo}
                      />
                      </Fragment>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              </motion.div>
            ),
          )}
        </AnimatePresence>
      </div>
    </Section>
  );
}

const recordVariants: Variants = {
  initial: {
    opacity: 0,
    y: -12,
   
  },
  animate: {
    opacity: 1,
    y: 0,
  
    transition: {
      duration: 0.3,
      ease: "easeOut",
    },
  },
  exit: {
    opacity: 0,
    y: -8,
  
    transition: {
      duration: 0.2,
      ease: "easeIn",
    },
  },
};

function Record({
  record,
  todo,
}: {
  record: SessionRecord;
  todo: (id: string) => Todo | undefined;
}) {
  const elapsed = formatFocusTime(record.elapsedMs);
  const duration = formatFocusTime(record.durationMs);

  const elapsedDisplay = elapsed ? String(elapsed.minutes).padStart(2,"0") + ":" + String(elapsed.seconds).padStart(2,"0") : "--:--";
  const durationDisplay = duration ? String(duration.minutes).padStart(2,"0") + ":" + String(duration.seconds).padStart(2,"0") : "--:--";

  const todoTitle = record.todoId?todo(record.todoId)?.title:null;

  const focusTitle = record.phase === "focus" && todoTitle? todoTitle : "Free focus" ;
  const breakTitle = record.phase === "shortBreak"?"Short break":"Long break";

  return (
      <motion.li
    layout
    variants={recordVariants}
    initial="initial"
    animate="animate"
    exit="exit"
    className="list-none"
  >
    <article className="flex gap-4 p-4 hover:bg-surface/40">
      <div className="text-foreground-muted">
        {
          record.mode === "focus" ? <BrainIcon size={24} /> : <CoffeeIcon size={24}/>
        }
      </div>

      <div className="w-full grid gap-1">
        <div className="w-full flex gap-2 justify-between">
          <Heading as="h3">
            {record.mode === "focus" ? focusTitle: breakTitle}
          </Heading>
          <Badge
            variant={record.status === "completed" ? "success" : "destructive"}
            size={"sm"}
          >
            {record.status}
          </Badge>
        </div>

        <motion.div
          className="flex gap-4 overflow-hidden"
        >
          <div className="flex items-center text-sm"><span className="text-foreground-muted">{record.mode}</span><DotOutlineIcon size={16} weight="fill" />{getTime(record.startedAt as number,{hour12:true,timeStyle:"short"})}<span>–</span>{getTime(record.completedAt as number,{hour12:true,timeStyle:"short"})}</div>
          <div className="ml-auto text-sm font-semibold flex gap-1 text-foreground-muted">
            <span className="text-link">{elapsedDisplay}</span>
            <span>/</span>
            <span className="">{durationDisplay}</span>
          </div>
        </motion.div>
      </div>
      </article>
    </motion.li>
  );
}

