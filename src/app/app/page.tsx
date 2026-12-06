"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MobileDashboard from "@/components/dashboard/MobileDashboard";
import { currentMonth, peso, todayKey } from "@/lib/money";

type Todo = {
  id: string;
  title: string;
  done: boolean;
};

type Habit = {
  id: string;
  name: string;
  logs: { date: string }[];
};

type Expense = {
  id: string;
  amount: number;
  category: string;
  note: string;
  date: string;
};

export default function Page() {
  const [name, setName] = useState("Kaibigan");
  const [greeting, setGreeting] = useState("Kumusta");
  const [dateLabel, setDateLabel] = useState("");
  const [budget, setBudget] = useState(0);
  const [spent, setSpent] = useState(0);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [streak, setStreak] = useState(1);
  const [loading, setLoading] = useState(true);

  const today = todayKey();
  const month = currentMonth();

  useEffect(() => {
    const now = new Date();
    const hour = Number(
      new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        hourCycle: "h23",
      }).format(now),
    );

    if (hour < 5) setGreeting("Magandang Gabi");
    else if (hour < 12) setGreeting("Magandang Umaga");
    else if (hour < 13) setGreeting("Magandang Tanghali");
    else if (hour < 18) setGreeting("Magandang Hapon");
    else setGreeting("Magandang Gabi");

    setDateLabel(
      new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(now),
    );

    async function loadStreak() {
      let legacyStreak = 1;
      let legacyLastOpen: string | null = null;

      try {
        legacyStreak = Number.parseInt(
          localStorage.getItem("streak") || "1",
          10,
        );
        legacyLastOpen = localStorage.getItem("lastOpen");
      } catch (storageError) {
        console.warn("Browser streak storage unavailable:", storageError);
      }

      try {
        const response = await fetch("/api/streak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            streak:
              Number.isFinite(legacyStreak) && legacyStreak > 0
                ? legacyStreak
                : 1,
            lastOpen: legacyLastOpen,
          }),
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to sync account streak");
        }

        const data = await response.json();
        setStreak(Math.max(1, Number(data.streak) || 1));
      } catch (error) {
        console.error("Dashboard streak sync failed:", error);

        try {
          const response = await fetch("/api/streak", {
            method: "GET",
            cache: "no-store",
          });

          if (!response.ok) {
            throw new Error("Unable to load saved account streak");
          }

          const data = await response.json();
          setStreak(Math.max(1, Number(data.streak) || 1));
        } catch (fallbackError) {
          console.error("Dashboard streak fallback failed:", fallbackError);
        }
      }
    }

    loadStreak();

    async function loadDashboard() {
      try {
        const [meRes, budgetRes, expensesRes, todosRes, habitsRes] =
          await Promise.all([
            fetch("/api/auth/me", { cache: "no-store" }),
            fetch("/api/budget", { cache: "no-store" }),
            fetch("/api/expenses", { cache: "no-store" }),
            fetch("/api/todos", { cache: "no-store" }),
            fetch("/api/habits", { cache: "no-store" }),
          ]);

        const [me, budgetData, expenseData, todoData, habitData] =
          await Promise.all([
            meRes.json(),
            budgetRes.json(),
            expensesRes.json(),
            todosRes.json(),
            habitsRes.json(),
          ]);

        if (me?.user?.name) setName(me.user.name);

        if (budgetRes.ok) {
          setBudget(Number(budgetData?.budget?.amount || 0));
        }

        if (expensesRes.ok) {
          const entries: Expense[] = expenseData?.expenses || [];
          const monthlyTotal = entries.reduce((total, expense) => {
            const expenseMonth = new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Manila",
              year: "numeric",
              month: "2-digit",
            }).format(new Date(expense.date));

            return expenseMonth === month
              ? total + Number(expense.amount)
              : total;
          }, 0);

          setSpent(monthlyTotal);
        }

        if (todosRes.ok) setTodos(todoData?.todos || []);
        if (habitsRes.ok) setHabits(habitData?.habits || []);
      } catch (error) {
        console.error("Dashboard loading failed:", error);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [month]);

  const openTodos = todos.filter((todo) => !todo.done);
  const completedHabits = habits.filter((habit) =>
    habit.logs.some((log) => log.date === today),
  ).length;

  const remaining = Math.max(0, budget - spent);
  const budgetPercent =
    budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;

  const shortcuts = [
    {
      href: "/app/budget",
      icon: "\u20B1",
      title: "Budget",
      description: "Track your spending",
    },
    {
      href: "/app/habits",
      icon: "\u2713",
      title: "To-do & Habits",
      description: "Organize your day",
    },
    {
      href: "/app/calc",
      icon: "\u26FD",
      title: "Gas & Commute",
      description: "Calculate your costs",
    },
    {
      href: "/app/sakay",
      icon: "\u2197",
      title: "Map Guide",
      description: "Find your route",
    },
  ];

  return (
    <>
      <MobileDashboard
        name={name}
        greeting={greeting}
        dateLabel={dateLabel}
        budget={budget}
        spent={spent}
        remaining={remaining}
        budgetPercent={budgetPercent}
        todos={todos}
        habits={habits}
        streak={streak}
        loading={loading}
        today={today}
        shortcuts={shortcuts}
        peso={peso}
      />
      <div className="hidden space-y-5 pb-8 sm:space-y-7 lg:block">
      <section className="relative overflow-hidden rounded-[1.5rem] bg-[#104d3d] p-5 text-white shadow-lg sm:rounded-[2rem] sm:p-9">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-1/3 h-48 w-48 rounded-full bg-yellow-300/10 blur-3xl" />

        <div className="relative">
          <p className="text-sm font-medium text-emerald-100">
            {dateLabel || "Your daily companion"}
          </p>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:mt-3 sm:text-4xl">
            {greeting}, {name}.
          </h1>

          <p className="mt-3 max-w-lg text-sm leading-relaxed text-emerald-100 sm:text-base">
            A little progress every day makes a big difference. Here's your
            day at a glance.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/app/habits"
              className="home-view-tasks rounded-full px-5 py-3 text-sm font-semibold transition"
            >
              View my tasks
            </Link>

            <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white">
              {(() => {
                const colors = [
                  "#FF7A00", "#FFD700", "#00E5FF", "#AA00FF",
                  "#FF4081", "#00E676", "#2979FF", "#FF1744",
                  "#FFFFFF", "#FF00FF",
                ];
                const tier = Math.floor(streak / 10);
                const color = colors[Math.min(tier, colors.length - 1)];
                const size = tier >= 10 ? 30 : tier >= 5 ? 26 : tier >= 3 ? 23 : 19;

                return (
                  <svg
                    width={size}
                    height={size}
                    viewBox="0 0 24 24"
                    style={{
                      display: "inline-block",
                      verticalAlign: "middle",
                      marginRight: 5,
                      filter: `drop-shadow(0 0 ${tier >= 5 ? 7 : 4}px ${color})`,
                    }}
                  >
                    {tier >= 3 && (
                      <path
                        d="M12 1C9 6 3 8 3 15a9 9 0 0 0 18 0c0-4-2-7-5-10 0 4-1 5-2 6C14 7 13 4 12 1Z"
                        fill={color}
                        opacity="0.35"
                      />
                    )}
                    <path
                      d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
                      fill={color}
                    />
                    {tier >= 5 && (
                      <path
                        d="M12 20c-2 0-3.5-1.5-3.5-3.5 0-1.5 1-2.5 2-3.5 0 1.5 1 2 1.5 2.5.5-1 1-1.5 1.5-2 1 1 2 2 2 3.5A3.5 3.5 0 0 1 12 20Z"
                        fill="#FFFFFF"
                        opacity="0.85"
                      />
                    )}
                    {tier >= 10 && (
                      <circle cx="12" cy="12" r="10" fill="none" stroke={color} strokeWidth="0.6" />
                    )}
                  </svg>
                );
              })()}
              {streak} day streak
            </span>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Your overview</h2>
            <p className="mt-1 text-sm text-muted">
              A quick look at how things are going.
            </p>
          </div>
          <span className="text-xs text-muted">This month</span>
        </div>

        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Link
            href="/app/budget"
            className="card block p-4 transition hover:-translate-y-1 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Monthly budget</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-lg font-semibold text-emerald-800">
                {"\u20B1"}
              </span>
            </div>

            <p className="mt-4 text-3xl font-semibold tracking-tight">
              {loading ? "\u2014" : peso(spent)}
            </p>

            <p className="mt-1 text-sm text-muted">
              {budget > 0
                ? `${peso(remaining)} remaining`
                : "Set your monthly budget"}
            </p>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${budgetPercent}%` }}
              />
            </div>

            <p className="mt-2 text-xs text-muted">
              {budget > 0
                ? `${peso(budget)} total budget`
                : "Start planning your expenses"}
            </p>
          </Link>

          <Link
            href="/app/habits"
            className="card block p-4 transition hover:-translate-y-1 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Open tasks</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-lg text-amber-800">
                {"\u2611"}
              </span>
            </div>

            <p className="mt-4 text-3xl font-semibold tracking-tight">
              {loading ? "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â" : openTodos.length}
            </p>

            <p className="mt-1 text-sm text-muted">
              {openTodos.length === 1
                ? "Task left to finish"
                : "Tasks left to finish"}
            </p>

            <p className="mt-5 text-sm font-medium text-emerald-700">
              View your to-do list {"\u2192"}
            </p>
          </Link>

          <Link
            href="/app/habits"
            className="card block p-4 transition hover:-translate-y-1 sm:col-span-2 sm:p-5 xl:col-span-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Habits today</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-lg text-sky-800">
                {"\u2726"}
              </span>
            </div>

            <p className="mt-4 text-3xl font-semibold tracking-tight">
              {loading ? "\u2014" : `${completedHabits}/${habits.length}`}
            </p>

            <p className="mt-1 text-sm text-muted">
              {habits.length === 0
                ? "Add your first habit"
                : "Daily habits completed"}
            </p>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-sky-600 transition-all"
                style={{
                  width: `${
                    habits.length
                      ? (completedHabits / habits.length) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="card p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Your tasks</h2>
              <p className="mt-1 text-sm text-muted">
                Keep moving, one task at a time.
              </p>
            </div>
            <Link
              href="/app/habits"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              View all {"\u2192"}
            </Link>
          </div>

          <div className="mt-5 space-y-2">
            {loading ? (
              <p className="rounded-2xl bg-paper p-4 text-sm text-muted">
                Loading your tasks...
              </p>
            ) : openTodos.length > 0 ? (
              openTodos.slice(0, 4).map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center gap-3 rounded-2xl bg-paper p-4"
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {todo.title}
                  </span>
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-paper px-4 py-7 text-center">
                {"\u2600\uFE0F"}
                <p className="mt-2 font-medium">You're all caught up.</p>
                <p className="mt-1 text-sm text-muted">
                  Add a task whenever something comes up.
                </p>
                <Link
                  href="/app/habits"
                  className="mt-4 inline-block text-sm font-semibold text-emerald-700"
                >
                  Add a task {"\u2192"}
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="card p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Daily habits</h2>
          <p className="mt-1 text-sm text-muted">
            Small routines, steady progress.
          </p>

          <div className="mt-5 space-y-3">
            {loading ? (
              <p className="text-sm text-muted">Loading your habits...</p>
            ) : habits.length > 0 ? (
              habits.slice(0, 4).map((habit) => {
                const done = habit.logs.some((log) => log.date === today);

                return (
                  <div key={habit.id} className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                        done
                          ? "bg-emerald-600 text-white"
                          : "bg-paper text-muted"
                      }`}
                    >
                      {done ? "\u2713" : "\u00B7"}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate text-sm ${
                        done ? "text-muted line-through" : "font-medium"
                      }`}
                    >
                      {habit.name}
                    </span>
                    <span className="text-xs text-muted">
                      {done ? "Done" : "Pending"}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl bg-paper px-4 py-7 text-center">
                {"\u{1F331}"}
                <p className="mt-2 font-medium">Start a healthy routine.</p>
                <p className="mt-1 text-sm text-muted">
                  Add habits you want to build.
                </p>
              </div>
            )}
          </div>

          <Link
            href="/app/habits"
            className="mt-5 inline-block text-sm font-semibold text-emerald-700 hover:underline"
          >
            Manage habits {"\u2192"}
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-xl font-semibold">Quick access</h2>
          <p className="mt-1 text-sm text-muted">
            Your everyday tools, just one tap away.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shortcuts.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="card group p-4 transition hover:-translate-y-1 sm:p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-xl font-semibold text-emerald-800 transition group-hover:bg-emerald-700 group-hover:text-white">
                {item.icon}
              </span>
              <p className="mt-4 text-sm font-semibold">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {item.description}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
    </>
  );
}


