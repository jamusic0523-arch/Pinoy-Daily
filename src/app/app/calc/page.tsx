"use client";

import { useEffect, useMemo, useState } from "react";

type Entry = {
  id: string;
  date: string;
  vehicle: string;
  fare: number;
  note: string;
};

type GasEntry = {
  id: string;
  date: string;
  distance: number;
  amount: number;
  octane: string;
};

const FUELS = ["91 Regular", "95 Premium", "97 Blaze", "Diesel"];

const VEHICLES = [
  "Jeep", "Train", "Bus", "UV", "Tricycle",
  "Taxi", "Move It", "Angkas", "Grab", "JoyRide",
];

export default function Page() {
  const [mode, setMode] = useState<"gas" | "commute">("gas");

  const [gDistance, setGDistance] = useState("");
  const [gAmount, setGAmount] = useState("");
  const [gOctane, setGOctane] = useState("95 Premium");
  const [gasEntries, setGasEntries] = useState<GasEntry[]>([]);

  const [vehicle, setVehicle] = useState("Jeep");
  const [fare, setFare] = useState("");
  const [note, setNote] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);

  const [todayStr, setTodayStr] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const today = new Date().toLocaleDateString("en-PH");
    setTodayStr(today);

    try {
      const savedCommute = localStorage.getItem("commute");
      const savedGas = localStorage.getItem("gas_simple");

      if (savedCommute) {
        const parsed = JSON.parse(savedCommute);
        if (Array.isArray(parsed)) setEntries(parsed);
      }

      if (savedGas) {
        const parsed = JSON.parse(savedGas);
        if (Array.isArray(parsed)) setGasEntries(parsed);
      }
    } catch {
      setError("Some saved records could not be loaded.");
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem("commute", JSON.stringify(entries));
    }
  }, [entries, loaded]);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem("gas_simple", JSON.stringify(gasEntries));
    }
  }, [gasEntries, loaded]);

  const todayEntries = useMemo(
    () => entries.filter((entry) => entry.date === todayStr),
    [entries, todayStr],
  );

  const todayGasEntries = useMemo(
    () => gasEntries.filter((entry) => entry.date === todayStr),
    [gasEntries, todayStr],
  );

  const todayTotal = todayEntries.reduce((sum, entry) => sum + entry.fare, 0);
  const todayGasTotal = todayGasEntries.reduce((sum, entry) => sum + entry.amount, 0);

  function addGas() {
    const distance = Number(gDistance);
    const amount = Number(gAmount);

    if (!gDistance || !gAmount || distance <= 0 || amount <= 0) {
      setError("Enter a valid distance and fuel amount.");
      return;
    }

    setError("");

    const newEntry: GasEntry = {
      id: `${Date.now()}-${Math.random()}`,
      date: todayStr,
      distance,
      amount,
      octane: gOctane,
    };

    setGasEntries((list) => [newEntry, ...list]);
    setGDistance("");
    setGAmount("");
  }

  function addCommute() {
    const amount = Number(fare);

    if (!fare || amount <= 0) {
      setError("Enter a valid fare amount.");
      return;
    }

    setError("");

    const newEntry: Entry = {
      id: `${Date.now()}-${Math.random()}`,
      date: todayStr,
      vehicle,
      fare: amount,
      note: note.trim(),
    };

    setEntries((list) => [newEntry, ...list]);
    setFare("");
    setNote("");
  }

  function removeGas(id: string) {
    if (!window.confirm("Delete this gas record?")) return;
    setGasEntries((list) => list.filter((entry) => entry.id !== id));
  }

  function removeCommute(id: string) {
    if (!window.confirm("Delete this commute record?")) return;
    setEntries((list) => list.filter((entry) => entry.id !== id));
  }

  const money = (amount: number) =>
    `₱${amount.toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <main className="mx-auto grid max-w-6xl gap-6 pb-10">
      <header>
        <p className="text-sm font-semibold tracking-wide text-emerald-600">
          DAILY EXPENSE TRACKER
        </p>
        <h1
          className="mt-2 text-3xl font-bold sm:text-4xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Gas & Commute
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Keep track of your fuel and daily transportation expenses.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span>⛽</span>
            Gas today
          </div>
          <p className="mt-2 text-2xl font-bold sm:text-3xl">
            {money(todayGasTotal)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {todayGasEntries.length} {todayGasEntries.length === 1 ? "record" : "records"}
          </p>
        </div>

        <div className="card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span>🚌</span>
            Commute today
          </div>
          <p className="mt-2 text-2xl font-bold sm:text-3xl">
            {money(todayTotal)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {todayEntries.length} {todayEntries.length === 1 ? "trip" : "trips"}
          </p>
        </div>
      </div>

      <div className="flex rounded-2xl bg-paper p-1.5">
        <button
          type="button"
          onClick={() => {
            setMode("gas");
            setError("");
          }}
          className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition ${
            mode === "gas"
              ? "bg-emerald-700 text-white shadow-sm"
              : "text-muted hover:text-emerald-600"
          }`}
        >
          ⛽ Gas
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("commute");
            setError("");
          }}
          className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition ${
            mode === "commute"
              ? "bg-emerald-700 text-white shadow-sm"
              : "text-muted hover:text-emerald-600"
          }`}
        >
          🚌 Commute
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {mode === "gas" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <section className="card p-5 sm:p-6">
            <p className="text-sm font-semibold text-emerald-600">
              FUEL EXPENSE
            </p>
            <h2
              className="mt-1 text-2xl font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Add gas record
            </h2>
            <p className="mt-1 text-sm text-muted">
              Record your fuel purchase and distance.
            </p>

            <div className="mt-5">
              <label className="mb-2 block text-sm font-semibold">
                Fuel type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {FUELS.map((fuel) => (
                  <button
                    key={fuel}
                    type="button"
                    onClick={() => setGOctane(fuel)}
                    className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                      gOctane === fuel
                        ? "border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                        : "border-[var(--border)] bg-paper hover:border-emerald-500"
                    }`}
                  >
                    {fuel}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              <label className="text-sm font-semibold">
                Distance traveled (km)
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={gDistance}
                  onChange={(event) => setGDistance(event.target.value)}
                  placeholder="e.g. 20"
                  className="field mt-2"
                />
              </label>

              <label className="text-sm font-semibold">
                Amount paid (₱)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={gAmount}
                  onChange={(event) => setGAmount(event.target.value)}
                  placeholder="e.g. 500"
                  className="field mt-2"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={addGas}
              disabled={!loaded}
              className="btn btn-primary mt-5 w-full"
            >
              Save gas record
            </button>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-emerald-600">
                  TODAY'S ACTIVITY
                </p>
                <h2
                  className="mt-1 text-2xl font-bold"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Gas records
                </h2>
              </div>
              <span className="rounded-xl bg-paper px-3 py-2 text-xs font-semibold text-muted">
                {todayGasEntries.length} records
              </span>
            </div>

            <div className="mt-5 rounded-2xl bg-emerald-700 p-4 text-white">
              <p className="text-sm text-emerald-100">Total gas expense today</p>
              <p className="mt-1 text-3xl font-bold">{money(todayGasTotal)}</p>
              <p className="mt-1 text-xs text-emerald-100">{todayStr || "Loading date..."}</p>
            </div>

            <div className="mt-4 grid gap-3">
              {todayGasEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-paper p-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{entry.octane}</p>
                    <p className="mt-1 text-xs text-muted">
                      {entry.distance} km traveled
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-bold">{money(entry.amount)}</span>
                    <button
                      type="button"
                      onClick={() => removeGas(entry.id)}
                      aria-label="Delete gas record"
                      className="rounded-lg px-2 py-1 text-sm font-semibold text-red-500 hover:bg-red-500/10"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}

              {todayGasEntries.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-8 text-center">
                  <p className="text-2xl">⛽</p>
                  <p className="mt-2 font-semibold">No gas records today</p>
                  <p className="mt-1 text-sm text-muted">
                    Your saved gas purchases will appear here.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {mode === "commute" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <section className="card p-5 sm:p-6">
            <p className="text-sm font-semibold text-emerald-600">
              TRANSPORTATION EXPENSE
            </p>
            <h2
              className="mt-1 text-2xl font-bold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Add commute trip
            </h2>
            <p className="mt-1 text-sm text-muted">
              Log your fare every time you travel.
            </p>

            <div className="mt-5">
              <label className="mb-2 block text-sm font-semibold">
                Select vehicle
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {VEHICLES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setVehicle(item)}
                    className={`rounded-xl border px-2 py-3 text-sm font-medium transition ${
                      vehicle === item
                        ? "border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                        : "border-[var(--border)] bg-paper hover:border-emerald-500"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              <label className="text-sm font-semibold">
                Fare amount (₱)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={fare}
                  onChange={(event) => setFare(event.target.value)}
                  placeholder="e.g. 15"
                  className="field mt-2"
                />
              </label>

              <label className="text-sm font-semibold">
                Trip note <span className="font-normal text-muted">(optional)</span>
                <input
                  type="text"
                  maxLength={80}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Work, school, home, mall..."
                  className="field mt-2"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={addCommute}
              disabled={!loaded}
              className="btn btn-primary mt-5 w-full"
            >
              Add commute trip
            </button>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-emerald-600">
                  TODAY'S ACTIVITY
                </p>
                <h2
                  className="mt-1 text-2xl font-bold"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Commute records
                </h2>
              </div>
              <span className="rounded-xl bg-paper px-3 py-2 text-xs font-semibold text-muted">
                {todayEntries.length} trips
              </span>
            </div>

            <div className="mt-5 rounded-2xl bg-emerald-700 p-4 text-white">
              <p className="text-sm text-emerald-100">Total commute expense today</p>
              <p className="mt-1 text-3xl font-bold">{money(todayTotal)}</p>
              <p className="mt-1 text-xs text-emerald-100">{todayStr || "Loading date..."}</p>
            </div>

            <div className="mt-4 grid gap-3">
              {todayEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-paper p-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{entry.vehicle}</p>
                    <p className="mt-1 break-words text-xs text-muted">
                      {entry.note || "No trip note"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-bold">{money(entry.fare)}</span>
                    <button
                      type="button"
                      onClick={() => removeCommute(entry.id)}
                      aria-label="Delete commute record"
                      className="rounded-lg px-2 py-1 text-sm font-semibold text-red-500 hover:bg-red-500/10"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}

              {todayEntries.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-8 text-center">
                  <p className="text-2xl">🚌</p>
                  <p className="mt-2 font-semibold">No commute trips today</p>
                  <p className="mt-1 text-sm text-muted">
                    Your saved commute expenses will appear here.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
