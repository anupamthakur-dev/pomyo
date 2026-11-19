"use client";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
    Popover,
  PopoverTrigger,
  PopoverContent,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  Checkbox,
  Progress,
  Separator,
} from "@pomyo/ui";
import { Play, Pause, ArrowRight, Settings, Clock3, Settings2 } from "lucide-react";


import { useState, type FormEvent } from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
  Input,
  Label,
} from "@pomyo/ui";

import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@pomyo/ui";

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@pomyo/ui";

export function FocusDurationSetting() {
  const [duration, setDuration] = useState("25");

  return (
    <div className="space-y-2">
      <Label htmlFor="focus-duration">
        Focus duration
      </Label>

      <Select value={duration} onValueChange={setDuration}>
        <SelectTrigger id="focus-duration">
          <SelectValue placeholder="Choose duration" />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="15">15 minutes</SelectItem>
          <SelectItem value="25">25 minutes</SelectItem>
          <SelectItem value="45">45 minutes</SelectItem>
          <SelectItem value="60">60 minutes</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

export function TaskTabs() {
  return (
    <Tabs defaultValue="active">
      <TabsList>
        <TabsTrigger value="active">Active</TabsTrigger>
        <TabsTrigger value="completed">Completed</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>

      <TabsContent value="active">
        Your active tasks
      </TabsContent>

      <TabsContent value="completed">
        Your completed tasks
      </TabsContent>

      <TabsContent value="history">
        Your focus history
      </TabsContent>
    </Tabs>
  );
}


export function ButtonDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4 p-8">
      <Button leftIcon={<Play size={18} />}>
        Start Focus
      </Button>

      <Button variant="secondary" leftIcon={<Pause size={18} />}>
        Pause
      </Button>

      <Button variant="outline" rightIcon={<ArrowRight size={18} />}>
        Explore Features
      </Button>

      <Button variant="ghost" size="icon" aria-label="Settings">
        <Settings size={20} />
      </Button>

      <Button loading>
        Saving
      </Button>
      <Button variant={"secondary"} disabled>
        Disabled
      </Button>
    </div>
  );
}



export function TaskPreview() {
  return (
    <Card className="max-w-sm">
      <CardHeader>
        <Badge variant="accent">In progress</Badge>

        <CardTitle>
          Build Pomyo's design system
        </CardTitle>

        <CardDescription>
          Finish reusable components and test them
          across both applications.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <p className="text-sm text-foreground-muted">
          2 of 4 focus sessions completed
        </p>

        <div className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-muted">
          <div className="h-full w-1/2 rounded-pill bg-primary" />
        </div>
      </CardContent>

      <CardFooter>
        <Button className="w-full">
          Continue Focus
        </Button>
      </CardFooter>
    </Card>
  );
}
function BadgeDemo(){
 return (
  <div className="flex flex-wrap items-center gap-4 p-8">
  <Badge variant={"primary"} size={"lg"}>Primary</Badge>
  <Badge variant={"secondary"} size={"md"}>Secondary</Badge>
  <Badge variant={"accent"} size={"sm"}>Accent</Badge>
  <Badge variant={"outline"}>Outline</Badge>
  <Badge variant={"destructive"}>destructive</Badge>
  <Badge variant={"success"}>success</Badge>
  <Badge variant={"warning"}>Warning</Badge>
  </div>
 )
}



export function CreateTaskDialog() {
  const [open, setOpen] = useState(false);
  const [taskName, setTaskName] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = taskName.trim();

    if (!name) return;

    // TODO: Save task using Pomyo's task store.
    console.log("New task:", name);

    setTaskName("");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>New task</Button>
      </DialogTrigger>

      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <DialogHeader>
            <DialogTitle>Create a task</DialogTitle>
            <DialogDescription>
              Add something you'd like to focus on.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="task-name">
              Task name
            </Label>

            <Input
              id="task-name"
              value={taskName}
              onChange={(event) =>
                setTaskName(event.target.value)
              }
              placeholder="What needs to be done?"
              autoFocus
              required
            />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">
                Cancel
              </Button>
            </DialogClose>

            <Button
              type="submit"
              disabled={!taskName.trim()}
            >
              Create task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function OverlayDemo() {
  const [duration, setDuration] = useState(25);
  const [open, setOpen] = useState(false);

  return (
    <TooltipProvider>
      <div className="flex items-center gap-4 p-8">
        {/* Popover example */}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              leftIcon={<Clock3 size={18} />}
              rightIcon={<Settings2 size={16} />}
            >
              {duration} minutes
            </Button>
          </PopoverTrigger>

          <PopoverContent align="start">
            <div className="space-y-3">
              <p className="font-display font-semibold">
                Focus duration
              </p>

              <div className="grid grid-cols-3 gap-2">
                {[15, 25, 50].map((minutes) => (
                  <Button
                    key={minutes}
                    size="sm"
                    variant={
                      duration === minutes
                        ? "primary"
                        : "outline"
                    }
                    onClick={() => {
                      setDuration(minutes);
                      setOpen(false);
                    }}
                  >
                    {minutes}m
                  </Button>
                ))}
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {/* Tooltip example */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Pause timer"
            >
              <Pause size={18} />
            </Button>
          </TooltipTrigger>

          <TooltipContent side="right">
            Pause timer
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center font-sans ">
      <BadgeDemo/>
    <ButtonDemo/>
    <TaskPreview/>
    <CreateTaskDialog/>
    <OverlayDemo/>
    <TaskTabs/>
    <Checkbox value={"checkbox"}/>
    <Progress max={100} value={10}/>
    <FocusDurationSetting/>
    <Separator/>
    </div>
  );
}
