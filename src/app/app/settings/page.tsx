"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme, type ThemeMode } from "@/components/ThemeProvider";

type Visibility = "public" | "private";

export default function SettingsPage() {
  const { mode, setMode } = useTheme();
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const response = await fetch("/api/settings", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load settings");

        const data = await response.json();

        if (active) {
          setVisibility(data.profileVisibility === "public" ? "public" : "private");
        }
      } catch {
        if (active) setMessage("Hindi ma-load ang settings. Pakisubukan ulit.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSettings();
    return () => { active = false; };
  }, []);

  async function updateVisibility(next: Visibility) {
    const previous = visibility;
    setVisibility(next);
    setSaving(true);
    setMessage("");

    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileVisibility: next }),
      });

      if (!response.ok) throw new Error("Unable to save");

      setMessage("Na-save ang profile visibility mo.");
    } catch {
      setMessage("Hindi na-save. Pakisubukan ulit.");
      setVisibility(previous);
    } finally {
      setSaving(false);
    }
  }

  const themes: { value: ThemeMode; label: string; description: string }[] = [
    { value: "auto", label: "Automatic", description: "Araw sa umaga, dark sa gabi" },
    { value: "light", label: "Light", description: "Maliwanag na appearance" },
    { value: "dark", label: "Dark", description: "Mas madilim na appearance" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/app" className="text-sm text-emerald-700 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="mt-3 text-3xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          I-personalize ang iyong Pinoy Daily experience.
        </p>
      </div>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-xl font-semibold">Appearance</h2>
          <p className="mt-1 text-sm text-gray-500">
            Piliin kung paano mo gustong makita ang Pinoy Daily.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {themes.map((theme) => (
            <button
              key={theme.value}
              type="button"
              onClick={() => setMode(theme.value)}
              aria-pressed={mode === theme.value}
              className={`rounded-2xl border p-4 text-left ${
                mode === theme.value
                  ? "border-emerald-600 ring-2 ring-emerald-600"
                  : "border-gray-200"
              }`}
            >
              <span className="block font-semibold">{theme.label}</span>
              <span className="mt-1 block text-xs text-gray-500">
                {theme.description}
              </span>
              {mode === theme.value && (
                <span className="mt-3 block text-xs font-semibold">✓ Selected</span>
              )}
            </button>
          ))}
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-xl font-semibold">Privacy</h2>
          <p className="mt-1 text-sm text-gray-500">
            Ikaw ang may kontrol kung public o private ang iyong profile.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Loading privacy settings...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => updateVisibility("public")}
              aria-pressed={visibility === "public"}
              className={`rounded-2xl border p-4 text-left ${
                visibility === "public"
                  ? "border-emerald-600 ring-2 ring-emerald-600"
                  : "border-gray-200"
              }`}
            >
              <span className="block text-lg">🌐 Public</span>
              <span className="mt-1 block text-sm text-gray-500">
                Maaaring makita ng ibang users ang iyong public profile.
              </span>
              {visibility === "public" && (
                <span className="mt-3 block text-xs font-semibold">✓ Selected</span>
              )}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => updateVisibility("private")}
              aria-pressed={visibility === "private"}
              className={`rounded-2xl border p-4 text-left ${
                visibility === "private"
                  ? "border-emerald-600 ring-2 ring-emerald-600"
                  : "border-gray-200"
              }`}
            >
              <span className="block text-lg">🔒 Private</span>
              <span className="mt-1 block text-sm text-gray-500">
                Hindi public ang iyong profile.
              </span>
              {visibility === "private" && (
                <span className="mt-3 block text-xs font-semibold">✓ Selected</span>
              )}
            </button>
          </div>
        )}

        {saving && <p className="text-sm text-gray-500">Saving...</p>}
        {message && <p role="status" className="text-sm text-gray-500">{message}</p>}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="text-xl font-semibold">About Pinoy Daily</h2>
        <p className="text-sm text-gray-500">
          Everyday tools for everyday Filipino life.
        </p>
        <p className="text-xs text-gray-400">Pinoy Daily</p>
      </section>
    </div>
  );
}
