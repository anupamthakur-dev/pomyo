# Mounting Pomyo
Merge app/ and features/ into apps/app/src/. Mount TimerProvider once above routing, with PomyoProvider immediately inside it. Both FocusSpace and Workspace belong inside these providers. Keep form drafts local and use a new object when editing preferences.

| UI | Public API |
| --- | --- |
| Preferences form | usePreferences() subscribes to settings. Call usePomyo().settings.save(draft) on Save and display thrown validation or storage errors. Durations are integer seconds from 1 through 86400. |
| Flow toggle | Read the current settings snapshot and save a copy with timer.flow changed. Use this same action in Settings and FocusSpace. |
| Set Timer | usePomyo().setOnce(seconds) applies to the idle phase. Changing phase or resetting clears it. |
| Todo Focus action | usePomyo().chooseTodo(id) queues that ID for the next focus. Pass null to clear. |
| Todo progress | usePomyo().history.forTodo(id) returns completed focus records. Re-read on completion or when opening Workspace. |
| Sound | Call usePomyo().sound.unlock() directly from a user gesture such as Start or Enable sound. Handle audio rejection independently and send Start immediately. |
| Timer controls | useTimer() exposes phase, timer snapshot and send. Keep existing start, pause, resume, cancel-flow and recovery controls. |

Settings, Todos and Sound have independent public modules. The coordinator is the sole cross-feature importer. The worker only receives timer preferences and an opaque todo ID. History entries are local to the browser. No Supabase schema or existing todo collection is required.
