"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { todayKey } from "@/lib/money";

type Todo = { id: string; title: string; done: boolean };
type Habit = { id: string; name: string; logs: { date: string }[] };

function getHabitStreak(habit: Habit) {
  const dates = new Set(habit.logs.map((log) => log.date));
  const today = todayKey();

  const [year, month, day] = today.split("-").map(Number);
  const cursor = new Date(Date.UTC(year, month - 1, day));

  let count = 0;

  for (let i = 0; i < 366; i += 1) {
    const key = cursor.toISOString().slice(0, 10);
    if (!dates.has(key)) break;

    count += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return count;
}

export function HabitsClient({
  initialTodos,
  initialHabits,
}: {
  initialTodos: Todo[];
  initialHabits: Habit[];
}) {
  const router = useRouter();
  const today = todayKey();

  const [todos, setTodos] = useState(initialTodos);
  const [habits, setHabits] = useState(initialHabits);
  const [task, setTask] = useState("");
  const [habitName, setHabitName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const activeTodos = useMemo(() => todos.filter((item) => !item.done), [todos]);
  const completedTodos = useMemo(() => todos.filter((item) => item.done), [todos]);
  const completedHabits = habits.filter((habit) =>
    habit.logs.some((log) => log.date === today),
  );

  const taskProgress = todos.length
    ? Math.round((completedTodos.length / todos.length) * 100)
    : 0;

  const habitProgress = habits.length
    ? Math.round((completedHabits.length / habits.length) * 100)
    : 0;

  async function addTodo(event: FormEvent) {
    event.preventDefault();
    const title = task.trim();
    if (!title || busy) return;

    setBusy("add-todo");
    setError("");

    try {
      const res = await fetch("/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not add task.");

      setTodos((list) => [data.todo, ...list]);
      setTask("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleTodo(todo: Todo) {
    if (busy) return;

    setBusy(todo.id);
    setError("");

    try {
      const res = await fetch(`/api/todos/${todo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !todo.done }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not update task.");

      setTodos((list) =>
        list.map((item) => (item.id === todo.id ? data.todo : item)),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function removeTodo(id: string) {
    if (busy || !window.confirm("Remove this task?")) return;

    setBusy(id);
    setError("");

    try {
      const res = await fetch(`/api/todos/${id}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not remove task.");

      setTodos((list) => list.filter((item) => item.id !== id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function addHabit(event: FormEvent) {
    event.preventDefault();
    const name = habitName.trim();
    if (!name || busy) return;

    setBusy("add-habit");
    setError("");

    try {
      const res = await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not add habit.");

      setHabits((list) => [...list, data.habit]);
      setHabitName("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleHabit(habit: Habit) {
    if (busy) return;

    setBusy(habit.id);
    setError("");

    try {
      const res = await fetch(`/api/habits/${habit.id}`, { method: "POST" });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not update habit.");

      setHabits((list) =>
        list.map((item) => {
          if (item.id !== habit.id) return item;

          const logs = data.done
            ? [...item.logs.filter((log) => log.date !== today), { date: today }]
            : item.logs.filter((log) => log.date !== today);

          return { ...item, logs };
        }),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function removeHabit(id: string) {
    if (busy || !window.confirm("Remove this habit and its check-in history?")) return;

    setBusy(id);
    setError("");

    try {
      const res = await fetch(`/api/habits/${id}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not remove habit.");

      setHabits((list) => list.filter((item) => item.id !== id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <header className="rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-lg sm:p-8">
        <p className="text-sm font-semibold text-emerald-100">YOUR DAILY ROUTINE</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl" style={{ fontFamily: "var(--font-display)" }}>
          To-do & Habits
        </h1>
        <p className="mt-2 max-w-xl text-sm text-emerald-50 sm:text-base">
          Small steps every day. Keep track of what needs to get done and the habits you want to build.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-2xl bg-white/15 p-4 backdrop-blur">
            <p className="text-sm text-emerald-100">Tasks completed</p>
            <p className="mt-1 text-3xl font-bold">{completedTodos.length}<span className="text-lg font-medium text-emerald-100"> / {todos.length}</span></p>
          </div>
          <div className="rounded-2xl bg-white/15 p-4 backdrop-blur">
            <p className="text-sm text-emerald-100">Habits checked in</p>
            <p className="mt-1 text-3xl font-bold">{completedHabits.length}<span className="text-lg font-medium text-emerald-100"> / {habits.length}</span></p>
          </div>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-emerald-600">GET THINGS DONE</p>
              <h2 className="mt-1 text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>My tasks</h2>
              <p className="mt-1 text-sm text-muted">One task at a time.</p>
            </div>
            <span className="rounded-xl bg-paper px-3 py-2 text-sm font-bold">{activeTodos.length} left</span>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-muted">Your progress</span>
              <span className="font-semibold">{taskProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${taskProgress}%` }} />
            </div>
          </div>

          <form onSubmit={addTodo} className="mt-5 flex gap-2">
            <input
              className="field min-w-0 flex-1"
              placeholder="Add a task..."
              value={task}
              onChange={(event) => setTask(event.target.value)}
              maxLength={80}
              required
            />
            <button className="btn btn-primary shrink-0" disabled={busy !== null}>
              {busy === "add-todo" ? "Adding..." : "Add"}
            </button>
          </form>

          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">To do</h3>
              <span className="text-xs text-muted">{activeTodos.length} tasks</span>
            </div>

            {activeTodos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-paper/50 px-4 py-8 text-center">
                <p className="text-2xl">✓</p>
                <p className="mt-2 font-semibold">All caught up!</p>
                <p className="mt-1 text-sm text-muted">Add a task whenever something comes up.</p>
              </div>
            ) : (
              <ul className="grid gap-2">
                {activeTodos.map((todo) => (
                  <li key={todo.id} className="flex min-w-0 items-center gap-3 rounded-2xl bg-paper px-3 py-3">
                    <input
                      type="checkbox"
                      checked={todo.done}
                      disabled={busy !== null}
                      onChange={() => toggleTodo(todo)}
                      className="h-6 w-6 shrink-0 accent-emerald-600"
                      aria-label={`Complete ${todo.title}`}
                    />
                    <span className="min-w-0 flex-1 break-words text-sm font-medium">{todo.title}</span>
                    <button type="button" disabled={busy !== null} onClick={() => removeTodo(todo.id)} className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold text-red-500 hover:bg-red-500/10 disabled:opacity-40">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {completedTodos.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-3 font-bold">Completed <span className="text-sm font-normal text-muted">({completedTodos.length})</span></h3>
              <ul className="grid gap-2">
                {completedTodos.map((todo) => (
                  <li key={todo.id} className="flex min-w-0 items-center gap-3 rounded-2xl bg-paper/60 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={todo.done}
                      disabled={busy !== null}
                      onChange={() => toggleTodo(todo)}
                      className="h-6 w-6 shrink-0 accent-emerald-600"
                      aria-label={`Undo ${todo.title}`}
                    />
                    <span className="min-w-0 flex-1 break-words text-sm text-muted line-through">{todo.title}</span>
                    <button type="button" disabled={busy !== null} onClick={() => removeTodo(todo.id)} className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold text-red-500 hover:bg-red-500/10 disabled:opacity-40">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-emerald-600">BUILD CONSISTENCY</p>
              <h2 className="mt-1 text-2xl font-bold" style={{ fontFamily: "var(--font-display)" }}>Daily habits</h2>
              <p className="mt-1 text-sm text-muted">Show up for yourself every day.</p>
            </div>
            <span className="rounded-xl bg-paper px-3 py-2 text-sm font-bold">{completedHabits.length}/{habits.length} today</span>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-muted">Today's progress</span>
              <span className="font-semibold">{habitProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${habitProgress}%` }} />
            </div>
          </div>

          <form onSubmit={addHabit} className="mt-5 flex gap-2">
            <input
              className="field min-w-0 flex-1"
              placeholder="Add a daily habit..."
              value={habitName}
              onChange={(event) => setHabitName(event.target.value)}
              maxLength={40}
              required
            />
            <button className="btn btn-primary shrink-0" disabled={busy !== null}>
              {busy === "add-habit" ? "Adding..." : "Add"}
            </button>
          </form>

          <div className="mt-6">
            {habits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-paper/50 px-4 py-8 text-center">
                <p className="text-2xl">☀️</p>
                <p className="mt-2 font-semibold">Start with one small habit</p>
                <p className="mt-1 text-sm text-muted">Add something you want to practice every day.</p>
              </div>
            ) : (
              <ul className="grid gap-3">
                {habits.map((habit) => {
                  const done = habit.logs.some((log) => log.date === today);
                  const currentStreak = getHabitStreak(habit);

                  return (
                    <li key={habit.id} className="rounded-2xl bg-paper p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="break-words font-semibold">{habit.name}</p>
                          <p className="mt-1 text-sm text-muted">
                            {currentStreak > 0 ? `🔥 ${currentStreak}-day streak` : "Start your streak today"}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => toggleHabit(habit)}
                          className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                            done
                              ? "bg-emerald-600 text-white"
                              : "border border-[var(--border)] bg-[var(--surface)] hover:border-emerald-500"
                          }`}
                        >
                          {busy === habit.id ? "Saving..." : done ? "✓ Done today" : "Check in"}
                        </button>
                      </div>
                      <div className="mt-3 flex justify-end">
                        <button type="button" disabled={busy !== null} onClick={() => removeHabit(habit.id)} className="inline-flex min-h-11 items-center text-sm font-semibold text-red-500 hover:underline disabled:opacity-40">
                          Remove habit
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
