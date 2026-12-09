import assert from "node:assert/strict";
import test from "node:test";
import { TodoCollection } from "../collection.ts";

function storage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

test("create, edit, complete, restore, reopen and delete", () => {
  const disk = storage();
  const todos = new TodoCollection(disk);
  todos.save("  Draw tomato  ", 2);
  const [first] = todos.getSnapshot();
  assert.equal(first.title, "Draw tomato");

  todos.save("Paint tomato", 3, first.id);
  assert.equal(todos.completeManually(first.id), true);

  const restored = new TodoCollection(disk);
  assert.deepEqual(restored.getSnapshot(), [{
    ...first,
    title: "Paint tomato",
    estimate: 3,
    completion: { completedAt: restored.getSnapshot()[0].completion.completedAt, method: "manual" },
  }]);

  assert.equal(restored.reopen(first.id), true);
  assert.equal(restored.getSnapshot()[0].completion, null);
  restored.remove(first.id);
  assert.deepEqual(restored.getSnapshot(), []);
});

test("invalid input, damaged records and stale edits preserve unrelated todos", () => {
  const disk = storage();
  disk.setItem("pomyo.v2.todo.bad", "{");
  const a = new TodoCollection(disk);
  const b = new TodoCollection(disk);
  assert.throws(() => a.save(" ", 1));
  assert.throws(() => a.save("title", 1.5));
  a.save("First", 1);
  b.save("Second", 2);
  a.reload();
  assert.equal(a.getSnapshot().length, 2);
  const id = a.getSnapshot()[0].id;
  b.remove(id);
  assert.throws(() => a.save("Stale edit", 1, id));
  a.reload();
  assert.equal(a.getSnapshot().length, 1);
});

test("failed writes do not publish optimistic state", () => {
  const disk = storage();
  const todos = new TodoCollection(disk);
  disk.setItem = () => { throw Error("Storage full"); };
  assert.throws(() => todos.save("Unsaved", 1), /Storage full/);
  assert.deepEqual(todos.getSnapshot(), []);
});
