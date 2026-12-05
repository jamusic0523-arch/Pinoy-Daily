"use client";

import { useEffect, useState } from "react";
import { peso } from "@/lib/money";

export function TotalMoneyTracker() {
  const [total, setTotal] = useState(0);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTotal() {
      try {
        const res = await fetch("/api/total-money", { cache: "no-store" });
        const data = await res.json();

        if (!res.ok) throw new Error(data.error ?? "Could not load balance.");

        if (active) setTotal(data.totalMoney);
      } catch {
        if (active) setError("Could not load your total. Please refresh.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTotal();
    return () => {
      active = false;
    };
  }, []);

  async function submitAmount(mode: "add" | "edit") {
    const value = Number(amount);

    if (!amount.trim() || !Number.isFinite(value) || value < 0 || (mode === "add" && value === 0)) {
      setError(mode === "add" ? "Enter an amount greater than zero." : "Enter a valid total.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/total-money", {
        method: mode === "add" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: value }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Could not update total.");
      }

      setTotal(data.totalMoney);
      setAmount("");
      setEditing(false);
      setMessage(mode === "add" ? "Money added successfully." : "Total updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <p className="text-sm font-semibold text-leaf">PERSONAL MONEY</p>
      <h2 className="mt-1 text-xl font-semibold">Total Money on Hand</h2>
      <p className="mt-1 text-sm text-muted">
        Your private running total. Update it whenever your actual money changes.
      </p>

      <div className="mt-5 rounded-2xl bg-paper p-5">
        <p className="text-xs font-medium text-muted">CURRENT TOTAL</p>
        {loading ? (
          <p className="mt-2 text-xl font-bold text-muted">Loading...</p>
        ) : (
          <p className="mt-2 break-words text-3xl font-bold tabular-nums">
            {peso(total)}
          </p>
        )}
        <p className="mt-2 text-xs text-muted">
          Separate from your personal budget and business tracker.
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 p-4">
          <h3 className="font-semibold">Add Money</h3>
          <p className="mt-1 text-xs text-muted">Add an amount to your current total.</p>
          <input
            className="field mt-3"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Amount (PHP)"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            disabled={saving || loading || editing}
          />
          <button
            type="button"
            className="btn btn-primary mt-2 w-full"
            disabled={saving || loading || editing || !amount.trim()}
            onClick={() => submitAmount("add")}
          >
            {saving && !editing ? "Saving..." : "+ Add Money"}
          </button>
        </div>

        <div className="rounded-2xl border border-gray-200 p-4">
          <h3 className="font-semibold">Edit Total</h3>
          <p className="mt-1 text-xs text-muted">Set a new total, higher or lower.</p>
          <input
            className="field mt-3"
            type="number"
            min="0"
            step="0.01"
            placeholder="New total (PHP)"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            disabled={saving || loading || !editing}
          />
          <button
            type="button"
            className="btn btn-secondary mt-2 w-full"
            disabled={saving || loading || (editing && !amount.trim())}
            onClick={() => {
              if (!editing) {
                setAmount("");
                setEditing(true);
                setError("");
                setMessage("");
                return;
              }
              submitAmount("edit");
            }}
          >
            {saving && editing ? "Saving..." : editing ? "Save New Total" : "Edit Total"}
          </button>
          {editing && (
            <button
              type="button"
              className="mt-2 w-full text-sm text-muted hover:underline"
              onClick={() => {
                setEditing(false);
                setAmount("");
                setError("");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-coral">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-leaf">{message}</p>}
    </section>
  );
}