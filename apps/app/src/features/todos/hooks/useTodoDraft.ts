import { useState, type FormEvent } from "react";
import { usePomyo } from "../../../PomyoProvider";
import type { Todo } from "../collection";

export type TodoDraft = { id?: string; title: string; estimate: string };
export type UpdateDraftArgs<T, U = { [K in keyof T]: Pick<T, K> }> = Partial<T> & U[keyof U];

export function useTodoDraft() {
  const { todos } = usePomyo();
  const [draft, setDraft] = useState<TodoDraft | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function edit(item?: Todo) {
    setDraft({ id: item?.id, title: item?.title ?? "", estimate: String(item?.estimate ?? 1) });
    setError("");
  }

  async function addTodo(event: FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    try {
      await todos.save(draft.title, Number(draft.estimate), draft.id);
      setDraft(null);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your changes.");
    } finally {
      setSaving(false);
    }
  }

  function closeDraft() { if (!saving) setDraft(null); }
  function updateDraft(payload: UpdateDraftArgs<TodoDraft>) {
    setDraft((previous) => (previous ? { ...previous, ...payload } : previous));
  }

  return { draft, edit, addTodo, updateDraft, closeDraft, error, saving };
}
