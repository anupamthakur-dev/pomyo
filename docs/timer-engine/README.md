# Timer Engine

The Timer Engine is the subsystem responsible for running Pomodoro timer
sessions, coordinating focus and break phases, publishing timer state to
the application, and preserving enough state to handle page reloads and
recovery.

This document is the entry point to the Timer Engine's engineering
documentation. It describes the subsystem's current responsibilities and
its major modules. Detailed behavior belongs in the linked documents
below.

## Scope and responsibilities

The Timer Engine currently owns:

-   Timer state and transitions such as configure, start, pause, resume,
    reset, and completion.
-   Pomodoro phase progression, including short and long break
    selection.
-   Association of a focus session with the selected todo.
-   Worker-based timer execution and communication with the application.
-   Periodic timer snapshots and persisted checkpoints.
-   Recovery handling for a timer that was running when the page was
    reloaded.
-   Optional flow behavior that starts the next session after a short
    buffer.
-   An extension point for attaching plugins to the timer client.

The Timer Engine does not, by itself, define the full Todos, Workspace,
History, or Analytics product experiences. Those areas consume timer
state or completion events and have their own responsibilities.

## High-level architecture

The browser application communicates with the timer through
`TimerClient`. The client creates a dedicated Web Worker and exchanges
commands and events with it. Inside the worker, `PomodoroController`
coordinates Pomodoro behavior and delegates timer mechanics to
`TimerRuntime` and `TimerCore`.

``` mermaid
flowchart TD
    APP["React application"]
    CLIENT["TimerClient"]
    WORKER["timer.worker.ts"]
    POMO["PomodoroController"]
    RUNTIME["TimerRuntime"]
    CORE["TimerCore"]
    SUPPORT["Supporting modules"]
    STORAGE[("Browser localStorage")]

    APP -->|"commands / subscriptions"| CLIENT
    CLIENT <-->|"postMessage / worker events"| WORKER
    CLIENT <-->|"checkpoint read / write"| STORAGE
    WORKER --> POMO
    POMO --> RUNTIME
    RUNTIME --> CORE
    WORKER --> SUPPORT
    POMO --> SUPPORT
    RUNTIME --> SUPPORT
```

The diagram shows responsibility and communication boundaries, not every
function call. In particular, `timer.worker.ts` is the coordinator that
receives commands, schedules timer work, and publishes snapshots,
checkpoints, and completion events.

## Module guide

The following table describes the nine Timer Engine modules reviewed for
this documentation.

  -----------------------------------------------------------------------
  Module                              Responsibility
  ----------------------------------- -----------------------------------
  `timer-client.ts`                   Application-facing client. Creates
                                      the worker, sends commands, exposes
                                      snapshots and subscriptions,
                                      handles worker events, and persists
                                      received checkpoints to browser
                                      storage.

  `timer.worker.ts`                   Worker entry point and coordinator.
                                      Bootstraps the runtime and
                                      controller, validates incoming
                                      commands, schedules ticks, performs
                                      server-time synchronization when
                                      configured, and publishes worker
                                      events.

  `pomodoro.ts`                       Pomodoro orchestration. Manages
                                      phases, configured durations,
                                      one-time duration overrides,
                                      selected and active todo
                                      association, completed focus count,
                                      pending completions, and flow
                                      buffer behavior.

  `timer-runtime.ts`                  Runtime coordination. Samples the
                                      monotonic clock, drives the core,
                                      manages checkpoint recovery, and
                                      reconciles recovery against bounded
                                      server-time estimates.

  `timer-core.ts`                     Timer state machine. Owns the timer
                                      snapshot and deadline and applies
                                      the low-level timer transitions.

  `types.ts`                          Shared timer contracts, including
                                      modes, statuses, snapshots,
                                      commands, completions, worker
                                      events, initial state, and
                                      timer-command validation.

  `checkpoint.ts`                     Persisted checkpoint contract and
                                      validation. Rejects unsupported or
                                      inconsistent checkpoint data before
                                      it is restored.

  `clock-policy.ts`                   Clock synchronization policy and
                                      types. Defines round-trip and
                                      server-anchor age limits and
                                      derives a bounded server-time
                                      interval from a request.

  `plugins.ts`                        Plugin registration utility.
                                      Attaches plugins to a `TimerClient`
                                      and stores cleanup functions for
                                      unregistering or clearing them.
  -----------------------------------------------------------------------

### Important module relationships

-   `TimerClient` does not execute timer transitions. It communicates
    with the worker.
-   `timer.worker.ts` owns the active `PomodoroController` and
    `TimerRuntime` instances.
-   `PomodoroController` applies product-level Pomodoro rules and
    delegates timer mechanics to `TimerRuntime`.
-   `TimerRuntime` wraps `TimerCore` with clock sampling and recovery
    behavior.
-   `TimerCore` is the low-level state-transition authority.
-   `plugins.ts` provides an integration utility around `TimerClient`.
    The reviewed modules do not establish that a particular plugin is
    registered automatically.

## Core concepts

### Timer mode and Pomodoro phase

These are related but different concepts:

-   **Timer mode** is either `focus` or `break`. It describes the broad
    kind of timer currently configured.
-   **Pomodoro phase** is `focus`, `shortBreak`, or `longBreak`. It
    describes the specific step in the Pomodoro cycle.

A short break and a long break both use the `break` timer mode. The
phase is maintained by `PomodoroController`.

### Timer status

The timer snapshot uses these statuses:

  -----------------------------------------------------------------------
  Status                              Meaning
  ----------------------------------- -----------------------------------
  `idle`                              Configured and ready to start.

  `running`                           A session is actively counting down
                                      against a deadline.

  `paused`                            A session has remaining time but is
                                      not counting down.

  `completed`                         The timer reached zero.

  `recovery`                          A previously running timer was
                                      restored from a checkpoint and
                                      requires recovery handling.
  -----------------------------------------------------------------------

### Snapshot, checkpoint, and completion

-   A **snapshot** is the current timer state exposed to the
    application.
-   A **checkpoint** is the persisted recovery payload. It includes the
    timer snapshot and can also include Pomodoro state, pending
    completions, and a server-time bound.
-   A **completion** is an event describing a finished timer session.
    Its core fields are `sessionId`, `mode`, and `durationMs`; Pomodoro
    orchestration may add `phase` and `todoId`, and recovery may add
    `recovered`.

These objects serve different purposes and should not be treated as
interchangeable.

## Command and event boundary

The timer accepts low-level commands such as `configure`, `start`,
`pause`, `resume`, `reset`, `sync`, and `accept-recovery`.

The Pomodoro controller also handles higher-level commands such as
`preferences`, `set-once`, `choose-todo`, `select-phase`, `set-flow`,
`cancel-flow`, `end-todo-focus`, and `ack-history`.

The worker publishes events including:

-   `ready` when bootstrap has completed.
-   `snapshot` when timer or Pomodoro state is published.
-   `checkpoint` when the worker sends persisted state to the client.
-   `complete` when a session completion is emitted.
-   `error` when a command or worker operation reports an error.

`checkpoint` is a client-handled worker message in the current
implementation; it is not part of the `WorkerEvent` union in `types.ts`.

## Key behavior and constraints

-   Timer durations are represented internally in milliseconds.
    User-facing configuration commands provide durations in seconds.
-   A running timer is based on a deadline and a monotonic clock sample,
    not on decrementing a counter once per second.
-   The worker schedules ticks while the timer is running or in
    recovery, and while a flow buffer is active.
-   A restored `running` snapshot becomes `recovery` in `TimerCore`; it
    is not immediately resumed.
-   Checkpoint data is validated before being passed into the worker
    runtime.
-   Server-time reconciliation uses bounded time estimates and
    configured uncertainty limits. If the bounds are not sufficiently
    trustworthy, recovery remains unresolved rather than silently
    guessing.
-   The worker routes returned completions through
    `PomodoroController.complete()` before publishing the completion
    event.
-   The plugin utility prevents duplicate registration by plugin ID and
    provides cleanup on unregister or clear. Registration itself must be
    performed by application code.

## Detailed documentation

The following documents are the planned detailed guides for this
subsystem. They will be added as each topic is documented and verified
against the source.

  -----------------------------------------------------------------------------
  Document                                  Coverage
  ----------------------------------------- -----------------------------------
  [Architecture](architecture.md)           Component responsibilities,
                                            dependencies, and boundaries

  [Lifecycle](lifecycle.md)                 Bootstrap, configure, start, tick,
                                            pause, resume, and completion

  [State management](state-management.md)   Timer and Pomodoro state,
                                            transitions, and invariants

  [Worker                                   Commands, messages, subscriptions,
  communication](worker-communication.md)   and publication

  [Persistence and                          Checkpoints, local storage,
  recovery](persistence-and-recovery.md)    restoration, and server-time
                                            reconciliation

  [Plugin system](plugin-system.md)         Plugin contract, registration, and
                                            cleanup
  -----------------------------------------------------------------------------

## Source of truth

This guide is based on the nine Timer Engine modules reviewed for this
documentation. When implementation and documentation disagree, the
current source code is authoritative. Update this guide and the relevant
detailed document when a change alters module responsibilities,
contracts, or system behavior.
