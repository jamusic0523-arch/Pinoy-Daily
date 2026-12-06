"use client";

import Link from "next/link";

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

type Shortcut = {
  href: string;
  icon: string;
  title: string;
  description: string;
};

type Props = {
  name: string;
  greeting: string;
  dateLabel: string;
  budget: number;
  spent: number;
  remaining: number;
  budgetPercent: number;
  todos: Todo[];
  habits: Habit[];
  streak: number;
  loading: boolean;
  today: string;
  shortcuts: Shortcut[];
  peso: (amount: number) => string;
};

export default function MobileDashboard({
  name,
  greeting,
  dateLabel,
  budget,
  spent,
  remaining,
  budgetPercent,
  todos,
  habits,
  streak,
  loading,
  today,
  shortcuts,
  peso,
}: Props) {
  const openTodos = todos.filter((todo) => !todo.done);
  const completedHabits = habits.filter((habit) =>
    habit.logs.some((log) => log.date === today),
  ).length;
  const firstName = name.trim().split(" ")[0] || "there";
  const progress = Math.min(100, Math.max(0, budgetPercent));
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "PD";

  return (
    <div className="pd-mobile-dashboard space-y-6 pb-4 lg:hidden">
<section className="relative overflow-hidden rounded-[1.8rem] bg-[#0a4d3c] p-5 text-white shadow-lg shadow-emerald-950/10">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full border-[26px] border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-20 -right-5 h-44 w-44 rounded-full bg-emerald-300/[0.08] blur-2xl" />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.15em] text-emerald-100/80">
              {dateLabel || "YOUR DAILY MOMENTUM"}
            </span>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold">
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
        marginRight: 4,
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

          <div className="mt-6">
            <p className="text-sm text-emerald-100/80">Let us make today count.</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight">
              Small steps.
              <br />
              Big progress.
            </h2>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-white/10 p-3.5">
            <div>
              <p className="text-xs text-emerald-100/80">Habits completed today</p>
              <p className="mt-1 text-xl font-bold">
                {loading ? "\u2014" : `${completedHabits} of ${habits.length}`}
              </p>
            </div>
            <Link
              href="/app/habits"
              className="home-view-habits shrink-0 whitespace-nowrap rounded-xl border-2 border-white px-4 py-2.5 text-xs font-extrabold shadow-md active:scale-95" style={{ backgroundColor: "#ffffff", color: "#0a4d3c", opacity: 1, flexShrink: 0, whiteSpace: "nowrap", position: "relative", zIndex: 1 }}
            >
              View habits {"\u2192"}
            </Link>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              MONEY OVERVIEW
            </p>
            <h2 className="mt-1 text-lg font-bold">Your budget</h2>
          </div>
          <Link
            href="/app/budget"
            className="text-xs font-bold text-emerald-700"
          >
            View details {"\u2192"}
          </Link>
        </div>

        <Link
          href="/app/budget"
          className="block rounded-[1.6rem] border border-gray-200 bg-[color:var(--card)] p-5 shadow-sm active:scale-[0.99]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted">Total spent this month</p>
              <p className="mt-2 text-3xl font-bold tracking-tight">
                {loading ? "\u2014" : peso(spent)}
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-xl font-bold text-emerald-800">
              {"\u20B1"}
            </span>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-muted">
                {budget > 0 ? `${Math.round(progress)}% of budget used` : "Budget progress"}
              </span>
              <span className="font-semibold">
                {budget > 0 ? peso(budget) : "Not set"}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[color:var(--paper)]">
              <div
                className="h-full rounded-full bg-[#0f6e56] transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
            <span className="text-xs text-muted">
              {budget > 0 ? "Remaining balance" : "Set your monthly budget"}
            </span>
            <span className="text-sm font-bold text-[#0f6e56]">
              {budget > 0 ? peso(remaining) : "Get started"}
            </span>
          </div>
        </Link>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Link
          href="/app/habits"
          className="rounded-[1.4rem] border border-gray-200 bg-[color:var(--card)] p-4 shadow-sm active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-lg text-amber-800">
            {"\u{1F4CB}"}
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight">
            {loading ? "\u2014" : openTodos.length}
          </p>
          <p className="mt-1 text-xs font-medium text-muted">Tasks remaining</p>
        </Link>

        <Link
          href="/app/habits"
          className="rounded-[1.4rem] border border-gray-200 bg-[color:var(--card)] p-4 shadow-sm active:scale-[0.98]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-lg text-emerald-800">
            {"\u2713"}
          </div>
          <p className="mt-4 text-3xl font-bold tracking-tight">
            {loading ? "\u2014" : `${completedHabits}/${habits.length}`}
          </p>
          <p className="mt-1 text-xs font-medium text-muted">Habits completed</p>
        </Link>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
      <section className="rounded-[1.6rem] border border-gray-200 bg-[color:var(--card)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              STAY ON TRACK
            </p>
            <h2 className="mt-1 text-lg font-bold">Your tasks</h2>
          </div>
          <Link href="/app/habits" className="text-xs font-bold text-emerald-700">
            See all {"\u2192"}
          </Link>
        </div>

        <div className="mt-4 space-y-2">
          {loading ? (
            <p className="rounded-xl bg-[color:var(--paper)] p-4 text-sm text-muted">
              Loading your tasks...
            </p>
          ) : openTodos.length > 0 ? (
            openTodos.slice(0, 4).map((todo, index) => (
              <div
                key={todo.id}
                className="flex items-center gap-3 rounded-xl bg-[color:var(--paper)]/70 p-3.5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-xs font-bold text-emerald-800">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {todo.title}
                </span>
                <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
              </div>
            ))
          ) : (
            <div className="rounded-xl bg-[color:var(--paper)] p-5 text-center">
              <p className="text-2xl">{"\u2728"}</p>
              <p className="mt-2 text-sm font-bold">All caught up!</p>
              <p className="mt-1 text-xs text-muted">You have no pending tasks.</p>
              <Link href="/app/habits" className="mt-3 inline-block text-xs font-bold text-emerald-700">
                Add a task {"\u2192"}
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-[1.6rem] border border-gray-200 bg-[color:var(--card)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              BUILD YOUR ROUTINE
            </p>
            <h2 className="mt-1 text-lg font-bold">Daily habits</h2>
          </div>
          <Link href="/app/habits" className="text-xs font-bold text-emerald-700">
            Manage {"\u2192"}
          </Link>
        </div>

        <div className="mt-4 space-y-1">
          {loading ? (
            <p className="py-3 text-sm text-muted">Loading your habits...</p>
          ) : habits.length > 0 ? (
            habits.slice(0, 4).map((habit) => {
              const done = habit.logs.some((log) => log.date === today);

              return (
                <div key={habit.id} className="flex items-center gap-3 py-2.5">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-[#0f6e56] text-white" : "bg-[color:var(--paper)] text-muted"}`}>
                    {done ? "\u2713" : "\u00B7"}
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-sm ${done ? "text-muted line-through" : "font-semibold"}`}>
                    {habit.name}
                  </span>
                  <span className={`text-xs font-semibold ${done ? "text-emerald-700" : "text-muted"}`}>
                    {done ? "Done" : "Pending"}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="rounded-xl bg-[color:var(--paper)] p-5 text-center">
              <p className="text-2xl">{"\u{1F331}"}</p>
              <p className="mt-2 text-sm font-bold">Start a new routine</p>
              <p className="mt-1 text-xs text-muted">Add habits you want to build.</p>
            </div>
          )}
        </div>
      </section>
      </div>

      <section>
        <div className="mb-3 px-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            MADE FOR YOUR EVERYDAY
          </p>
          <h2 className="mt-1 text-lg font-bold">Explore your tools</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {shortcuts.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-32 flex-col rounded-[1.4rem] border border-gray-200 bg-[color:var(--card)] p-4 shadow-sm transition active:scale-[0.97]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-xl text-emerald-800">
                {item.icon}
              </span>
              <p className="mt-3 text-sm font-bold">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}