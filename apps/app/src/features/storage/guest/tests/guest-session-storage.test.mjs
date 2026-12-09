import assert from "node:assert/strict";
import test from "node:test";
import { createGuestSessionStorage } from "../guest-session-storage.ts";

function makeStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test("guest adapter namespaces Pomyo keys and hides unrelated storage keys", () => {
  const backing = makeStorage();
  backing.setItem("another-app.theme", "dark");
  const guest = createGuestSessionStorage(backing);

  guest.setItem("pomyo.v2.todo.todo-1", "todo-data");

  assert.equal(guest.length, 1);
  assert.equal(guest.key(0), "pomyo.v2.todo.todo-1");
  assert.equal(guest.getItem("pomyo.v2.todo.todo-1"), "todo-data");
  assert.equal(guest.getItem("another-app.theme"), null);
  assert.equal(backing.getItem("another-app.theme"), "dark");
});

test("guest data survives adapter recreation over the same tab storage", () => {
  const backing = makeStorage();
  const first = createGuestSessionStorage(backing);
  first.setItem("pomyo.preferences.v1", '{"timer":{}}');

  const afterReload = createGuestSessionStorage(backing);
  assert.equal(afterReload.getItem("pomyo.preferences.v1"), '{"timer":{}}');
});

test("separate tab storage objects remain independent", () => {
  const tabA = createGuestSessionStorage(makeStorage());
  const tabB = createGuestSessionStorage(makeStorage());

  tabA.setItem("pomyo.v2.todo.todo-1", "A");
  tabB.setItem("pomyo.v2.todo.todo-1", "B");

  assert.equal(tabA.getItem("pomyo.v2.todo.todo-1"), "A");
  assert.equal(tabB.getItem("pomyo.v2.todo.todo-1"), "B");
});
