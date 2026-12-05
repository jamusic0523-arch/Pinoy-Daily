"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const avatars = [
  "😀", "😎", "😊", "🥳",
  "🐱", "🐶", "🐼", "🦊",
  "🐸", "🐻", "🐯", "🐰",
];

export default function ProfilePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [avatar, setAvatar] = useState("😀");
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load profile");

        const data = await response.json();
        if (!active) return;

        setName(data.profile.name ?? "");
        setUsername(data.profile.username ?? "");
        setAvatar(data.profile.avatar ?? "😀");
        setProfilePhotoUrl(data.profile.profilePhotoUrl ?? null);
      } catch {
        if (active) setMessage("Unable to load your profile. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => { active = false; };
  }, []);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          avatar,
          profilePhotoUrl,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to save profile");
      }

      setMessage("Your profile has been saved successfully.");
      window.dispatchEvent(new Event("profile-updated"));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/app" className="text-sm text-emerald-700 hover:underline">
          Back to Home
        </Link>
        <h1 className="mt-3 text-3xl font-bold">My Profile</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your name, username, and profile appearance.
        </p>
      </div>

      {loading ? (
        <section className="card p-5">
          <p className="text-sm text-gray-500">Loading your profile...</p>
        </section>
      ) : (
        <form onSubmit={saveProfile} className="space-y-6">
          <section className="card space-y-5 p-5">
            <div>
              <h2 className="text-xl font-semibold">Profile picture</h2>
              <p className="mt-1 text-sm text-gray-500">
                Choose an avatar for your profile.
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border bg-gray-100 text-4xl">
                {profilePhotoUrl ? (
                  <img
                    src={profilePhotoUrl}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  avatar
                )}
              </div>
              <div>
                <p className="font-semibold">{name || "Your name"}</p>
                <p className="text-sm text-gray-500">
                  @{username || "username"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {avatars.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setAvatar(item);
                    setProfilePhotoUrl(null);
                  }}
                  aria-label={`Choose avatar ${item}`}
                  aria-pressed={avatar === item && !profilePhotoUrl}
                  className={`flex aspect-square items-center justify-center rounded-2xl border text-3xl ${
                    avatar === item && !profilePhotoUrl
                      ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600"
                      : "border-gray-200"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <p className="text-xs text-gray-500">
              Profile photo upload will be added next.
            </p>
          </section>

          <section className="card space-y-4 p-5">
            <div>
              <h2 className="text-xl font-semibold">Personal information</h2>
              <p className="mt-1 text-sm text-gray-500">
                Your display name and unique username.
              </p>
            </div>

            <div>
              <label htmlFor="profile-name" className="mb-2 block text-sm font-medium">
                Display name
              </label>
              <input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={40}
                required
                className="w-full rounded-xl border border-gray-300 bg-transparent px-4 py-3"
                placeholder="Your display name"
              />
            </div>

            <div>
              <label htmlFor="profile-username" className="mb-2 block text-sm font-medium">
                Username
              </label>
              <div className="flex items-center rounded-xl border border-gray-300 px-4">
                <span className="text-gray-500">@</span>
                <input
                  id="profile-username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value.toLowerCase())}
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  required
                  className="w-full bg-transparent px-2 py-3 outline-none"
                  placeholder="yourusername"
                />
              </div>
              <p className="mt-2 text-xs text-gray-500">
                3–20 characters. Letters, numbers, and underscores only.
                Usernames must be unique.
              </p>
            </div>
          </section>

          <section className="card space-y-3 p-5">
            <h2 className="text-xl font-semibold">Privacy</h2>
            <p className="text-sm text-gray-500">
              Choose Public or Private in your Settings.
            </p>
            <Link
              href="/app/settings"
              className="inline-flex rounded-full border px-4 py-2 text-sm font-medium hover:bg-gray-50"
            >
              Open Privacy Settings
            </Link>
          </section>

          <div className="space-y-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>

            {message && (
              <p role="status" className="text-center text-sm text-gray-500">
                {message}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  );
}


