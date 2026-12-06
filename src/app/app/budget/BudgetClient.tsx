"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { peso } from "@/lib/money";
import { BusinessTracker } from "./BusinessTracker";
import { TotalMoneyTracker } from "./TotalMoneyTracker";

const CATEGORIES = [
  "Food",
  "Commute",
  "Bills",
  "Load / internet",
  "School",
  "Fun",
  "Health",
  "Other",
];

type Expense = {
  id: string;
  amount: number;
  category: string;
  note: string;
  date: string;
};

export function BudgetClient({
  month,
  initialBudget,
  initialExpenses,
}: {
  month: string;
  initialBudget: number;
  initialExpenses: Expense[];
}) {
  const router = useRouter();
  const [budget, setBudget] = useState(initialBudget ? String(initialBudget) : "");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [note, setNote] = useState("");
  const [expenses, setExpenses] = useState(initialExpenses);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<"finance" | "money" | "business">("finance");

  const spent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses],
  );

  const budgetNum = Number(budget) || 0;
  const left = budgetNum - spent;
  const pct = budgetNum ? Math.min(100, (spent / budgetNum) * 100) : 0;

  async function saveBudget(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const res = await fetch("/api/budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(budget) || 0, month }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Could not save budget.");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function addExpense(event: FormEvent) {
    event.preventDefault();
    setError("");

    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          category,
          note,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Could not save expense.");
        return;
      }

      setExpenses((list) => [data.expense, ...list]);
      setAmount("");
      setNote("");
      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    }
  }

  async function remove(id: string) {
    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        setError("Could not remove expense. Please try again.");
        return;
      }

      setExpenses((list) => list.filter((item) => item.id !== id));
      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    }
  }

  return (
    <div className="grid gap-5">
      <nav className="grid grid-cols-3 gap-2" aria-label="Budget sections">
        <button type="button" onClick={() => setActiveSection("finance")} className={`rounded-2xl border p-3 text-center text-sm font-semibold transition ${activeSection === "finance" ? "border-leaf bg-leaf text-white" : "border-gray-200 bg-paper text-muted"}`}>
          Personal Finance
        </button>
        <button type="button" onClick={() => setActiveSection("money")} className={`rounded-2xl border p-3 text-center text-sm font-semibold transition ${activeSection === "money" ? "border-leaf bg-leaf text-white" : "border-gray-200 bg-paper text-muted"}`}>
          Personal Money
        </button>
        <button type="button" onClick={() => setActiveSection("business")} className={`rounded-2xl border p-3 text-center text-sm font-semibold transition ${activeSection === "business" ? "border-leaf bg-leaf text-white" : "border-gray-200 bg-paper text-muted"}`}>
          Business & Income
        </button>
      </nav>

      {activeSection === "finance" && (
        <>
          <div className="grid min-w-0 gap-5 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="grid min-w-0 gap-5">
        <section className="card overflow-hidden p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-leaf">
                PERSONAL FINANCE
              </p>
              <h1
                className="mt-1 text-3xl font-semibold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                My Budget
              </h1>
              <p className="mt-1 text-sm text-muted">
                Month {month} · Philippine pesos
              </p>
            </div>
            <span className="rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-leaf">
              Monthly overview
            </span>
          </div>

          <div className="mt-6 rounded-2xl bg-paper p-4 sm:p-5">
            <p className="text-xs font-semibold tracking-wide text-muted">
              MONTHLY BUDGET
            </p>
            <p className="mt-2 text-3xl font-bold sm:text-4xl">
              {peso(budgetNum)}
            </p>

            <form onSubmit={saveBudget} className="mt-4 flex gap-2">
              <input
                className="field min-w-0"
                type="number"
                min="0"
                step="1"
                placeholder="Set monthly budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
              <button
                className="btn btn-primary shrink-0"
                type="submit"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </form>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-gray-200 p-4">
              <p className="text-xs font-medium text-muted">TOTAL SPENT</p>
              <p className="mt-2 text-xl font-bold sm:text-2xl">
                {peso(spent)}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 p-4">
              <p className="text-xs font-medium text-muted">
                {left < 0 ? "OVER BUDGET" : "REMAINING"}
              </p>
              <p
                className={`mt-2 text-xl font-bold sm:text-2xl ${
                  left < 0 ? "text-coral" : "text-leaf"
                }`}
              >
                {peso(Math.abs(left))}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex justify-between gap-3 text-sm">
              <span className="font-semibold">Budget progress</span>
              <span className="text-muted">{Math.round(pct)}%</span>
            </div>

            <div className="mt-3 h-3 overflow-hidden rounded-full bg-paper">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: left < 0 ? "var(--coral)" : "var(--leaf)",
                }}
              />
            </div>

            <p className="mt-2 text-xs text-muted">
              {budgetNum <= 0
                ? "Set your monthly budget to start tracking your spending."
                : left < 0
                  ? "You have exceeded your monthly budget."
                  : `${peso(left)} remaining from your monthly budget.`}
            </p>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div>
            <p className="text-sm font-semibold text-leaf">QUICK ENTRY</p>
            <h2 className="mt-1 text-xl font-semibold">Add an expense</h2>
            <p className="mt-1 text-sm text-muted">
              Record your spending to keep your budget updated.
            </p>
          </div>

          <form onSubmit={addExpense} className="mt-5 grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="mb-1.5 block text-sm font-medium">
                  Amount (₱)
                </label>
                <input
                  className="field"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1.5 block text-sm font-medium">
                  Category
                </label>
                <select
                  className="field"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Note (optional)
              </label>
              <input
                className="field"
                placeholder="What did you spend on?"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-coral">
                {error}
              </p>
            )}

            <button className="btn btn-primary w-full" type="submit">
              + Log expense
            </button>
          </form>
        </section>
      </div>


      <section className="card min-w-0 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-leaf">TRANSACTIONS</p>
            <h2 className="mt-1 text-xl font-semibold">Recent expenses</h2>
          </div>
          <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-muted">
            {expenses.length} entries
          </span>
        </div>

        {expenses.length === 0 ? (
          <div className="mt-5 rounded-2xl bg-paper px-4 py-10 text-center">
            <div className="text-3xl">🧾</div>
            <p className="mt-3 font-semibold">No expenses yet</p>
            <p className="mt-1 text-sm text-muted">
              Your recorded expenses will appear here.
            </p>
          </div>
        ) : (
          <ul className="mt-5 grid gap-2">
            {expenses.map((item) => (
              <li
                key={item.id}
                className="flex min-w-0 flex-col gap-3 rounded-2xl bg-paper p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{item.category}</p>
                  <p className="mt-1 truncate text-sm text-muted">
                    {item.note ||
                      new Date(item.date).toLocaleDateString("en-PH")}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <strong className="whitespace-nowrap">
                    {peso(item.amount)}
                  </strong>
                  <button
                    className="inline-flex min-h-11 items-center text-sm font-medium text-coral hover:underline"
                    onClick={() => remove(item.id)}
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
          </section>
          </div>
        </>
      )}

      {activeSection === "money" && <TotalMoneyTracker />}

      {activeSection === "business" && <BusinessTracker />}
    </div>
  );
}