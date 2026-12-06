"use client";

import { useEffect, useMemo, useState } from "react";
import { peso } from "@/lib/money";

type EntryType = "CAPITAL" | "INCOME" | "EXPENSE";

type Entry = {
  id: string;
  title: string;
  type: EntryType;
  amount: number;
  note: string;
  date: string;
};

const TYPE_LABELS: Record<EntryType, string> = {
  CAPITAL: "Puhunan",
  INCOME: "Kita / Revenue",
  EXPENSE: "Business Expense",
};

export function BusinessTracker() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<EntryType>("CAPITAL");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEntries() {
      try {
        const res = await fetch("/api/business-entries", {
          cache: "no-store",
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error ?? "Could not load records.");
        }

        if (active) setEntries(data.entries ?? []);
      } catch {
        if (active) setError("Could not load your records. Please refresh.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEntries();

    return () => {
      active = false;
    };
  }, []);

  const totals = useMemo(() => {
    return entries.reduce(
      (sum, entry) => {
        if (entry.type === "CAPITAL") sum.capital += entry.amount;
        if (entry.type === "INCOME") sum.income += entry.amount;
        if (entry.type === "EXPENSE") sum.expenses += entry.amount;
        return sum;
      },
      { capital: 0, income: 0, expenses: 0 },
    );
  }, [entries]);

  const profit = totals.income - totals.expenses;

  async function addEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const res = await fetch("/api/business-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          type,
          amount: Number(amount),
          note,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Could not save record.");
        return;
      }

      setEntries((current) => [data.entry, ...current]);
      setTitle("");
      setAmount("");
      setNote("");
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(id: string) {
    setError("");

    try {
      const res = await fetch(
        `/api/business-entries/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Could not remove record.");
        return;
      }

      setEntries((current) => current.filter((entry) => entry.id !== id));
    } catch {
      setError("Could not connect. Please try again.");
    }
  }

  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <div>
        <p className="text-sm font-semibold text-leaf">BUSINESS & INCOME</p>
        <h2 className="mt-1 text-xl font-semibold">
          Puhunan at Kita Tracker
        </h2>
        <p className="mt-1 text-sm text-muted">
          Track your capital, revenue, and business expenses separately from
          your personal budget.
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-muted">TOTAL PUHUNAN</p>
          <p className="mt-2 text-xl font-bold">{peso(totals.capital)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-muted">TOTAL KITA</p>
          <p className="mt-2 text-xl font-bold">{peso(totals.income)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-muted">BUSINESS EXPENSES</p>
          <p className="mt-2 text-xl font-bold">{peso(totals.expenses)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-muted">NET PROFIT / LOSS</p>
          <p
            className={`mt-2 text-xl font-bold ${
              profit < 0 ? "text-coral" : "text-leaf"
            }`}
          >
            {profit < 0 ? "-" : ""}{peso(Math.abs(profit))}
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs text-muted">
        Net profit = Kita minus business expenses. Hiwalay ang puhunan at hindi
        ito ibinabawas sa personal monthly budget.
      </p>

      <div className="mt-6 border-t border-gray-200 pt-5">
        <h3 className="font-semibold">Add a record</h3>

        <form onSubmit={addEntry} className="mt-4 grid gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Record name
            </label>
            <input
              className="field"
              placeholder="e.g. Online shop, Phone sale, Freelance"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Record type
              </label>
              <select
                className="field"
                value={type}
                onChange={(event) => setType(event.target.value as EntryType)}
              >
                <option value="CAPITAL">Puhunan</option>
                <option value="INCOME">Kita / Revenue</option>
                <option value="EXPENSE">Business Expense</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Amount (PHP)
              </label>
              <input
                className="field"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Note (optional)
            </label>
            <input
              className="field"
              placeholder="Additional details"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={200}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-coral">{error}</p>
          )}

          <button
            className="btn btn-primary w-full"
            type="submit"
            disabled={saving}
          >
            {saving ? "Saving..." : "+ Add record"}
          </button>
        </form>
      </div>

      <div className="mt-6 border-t border-gray-200 pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">Record history</h3>
          <span className="text-xs text-muted">{entries.length} records</span>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-muted">Loading records...</p>
        ) : entries.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-paper p-5 text-center">
            <p className="font-semibold">No records yet</p>
            <p className="mt-1 text-sm text-muted">
              Your capital, income, and expenses will appear here.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-2">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex min-w-0 flex-col gap-2 rounded-2xl bg-paper p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{entry.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {TYPE_LABELS[entry.type]} ·{" "}
                    {new Date(entry.date).toLocaleDateString("en-PH")}
                  </p>
                  {entry.note && (
                    <p className="mt-1 break-words text-xs text-muted">
                      {entry.note}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <strong className="whitespace-nowrap">
                    {peso(entry.amount)}
                  </strong>
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center text-sm font-medium text-coral hover:underline"
                    onClick={() => removeEntry(entry.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}