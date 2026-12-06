"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme, type ThemeMode } from "@/components/ThemeProvider";

type Visibility = "public" | "private";

export default function SettingsPage() {
  const { mode, setMode } = useTheme();
  const router = useRouter();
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
        if (active) setMessage("Unable to load settings. Please try again.");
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

      setMessage("Your profile visibility has been saved.");
    } catch {
      setMessage("Unable to save your settings. Please try again.");
      setVisibility(previous);
    } finally {
      setSaving(false);
    }
  }


  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }
  const themes: { value: ThemeMode; label: string; description: string }[] = [
    { value: "auto", label: "Automatic", description: "Light during the day, dark at night" },
    { value: "light", label: "Light", description: "A bright and clean appearance" },
    { value: "dark", label: "Dark", description: "A darker appearance" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/app" className="text-sm text-emerald-700 hover:underline">
          Back to Home
        </Link>
        <h1 className="mt-3 text-3xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Personalize your Pinoy Daily experience.
        </p>
      </div>

      <section className="card space-y-3 p-5">
        <div>
          <h2 className="text-xl font-semibold">Profile</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage your display name, username, and profile picture.
          </p>
        </div>
        <Link
          href="/app/profile"
          className="inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-medium hover:bg-gray-50"
        >
          Manage Profile
        </Link>
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-xl font-semibold">Appearance</h2>
          <p className="mt-1 text-sm text-gray-500">
            Choose how you want Pinoy Daily to look.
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
                <span className="mt-3 block text-xs font-semibold">Selected</span>
              )}
            </button>
          ))}
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-xl font-semibold">Privacy</h2>
          <p className="mt-1 text-sm text-gray-500">
            You're in control of your profile's visibility. Choose how you want others to see you on Pinoy Daily.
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
              <span className="block text-lg">Public</span>
              <span className="mt-1 block text-sm text-gray-500">
                Other users can view your public profile.
              </span>
              {visibility === "public" && (
                <span className="mt-3 block text-xs font-semibold">Selected</span>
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
              <span className="block text-lg">Private</span>
              <span className="mt-1 block text-sm text-gray-500">
                Your profile is hidden from other users.
              </span>
              {visibility === "private" && (
                <span className="mt-3 block text-xs font-semibold">Selected</span>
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

      <section className="card space-y-3 p-5">
        <h2 className="text-xl font-semibold">Account</h2>
        <p className="text-sm text-gray-500">
          Sign out of your Pinoy Daily account on this device.
        </p>
        <button
          type="button"
          onClick={logout}
          className="inline-flex min-h-12 items-center rounded-full border border-red-300 px-5 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Logout
        </button>
      </section>
    </div>
  );
}

