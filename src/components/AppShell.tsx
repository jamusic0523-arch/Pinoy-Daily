"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/app", label: "Home" },
  { href: "/app/budget", label: "Budget" },
  { href: "/app/habits", label: "To-do & habits" },
  { href: "/app/calc", label: "Gas & Commute" },
  { href: "/app/sakay", label: "Map Guide" },
  { href: "/app/settings", label: "Settings" }
];

function getFireColor(streak: number) {
  const colors = [
    "#FF7A00",
    "#FFD700",
    "#00E5FF",
    "#AA00FF",
    "#FF4081",
    "#00E676",
    "#2979FF",
    "#FF1744",
    "#FFFFFF",
    "#FF00FF",
  ];

  const tier = Math.floor(streak / 10);
  return colors[Math.min(tier, colors.length - 1)];
}

function FlameIcon({ color, streak, size = 18 }: {
  color: string;
  streak: number;
  size?: number;
}) {
  const tier = Math.floor(streak / 10);
  const flameSize = tier >= 10 ? 32 : tier >= 5 ? 27 : tier >= 3 ? 23 : size;

  return (
    <svg
      width={flameSize}
      height={flameSize}
      viewBox="0 0 24 24"
      style={{
        verticalAlign: "middle",
        display: "inline-block",
        filter: `drop-shadow(0 0 ${tier >= 5 ? 7 : 3}px ${color})`,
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
        <circle cx="12" cy="12" r="10" fill="none" stroke={color} strokeWidth="0.6" opacity="0.8" />
      )}
    </svg>
  );
}

export function AppShell({
  children,
  name,
}: {
  children: React.ReactNode;
  name: string;
}) {
  const pathname = usePathname();
  const [fireOn, setFireOn] = useState(true);
  const [streak, setStreak] = useState(1);
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    const introTimer = setTimeout(() => setShowIntro(false), 2300);
    return () => clearTimeout(introTimer);
  }, []);

  const [profileAvatar, setProfileAvatar] = useState<{
    avatar: string | null;
    profilePhotoUrl: string | null;
    name: string;
  }>({
    avatar: "😀",
    profilePhotoUrl: null,
    name,
  });

  useEffect(() => {
    let cancelled = false;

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

        if (!cancelled) {
          setStreak(Math.max(1, Number(data.streak) || 1));
          setFireOn(data.fireOn !== false);
        }
      } catch (error) {
        console.error("Streak sync failed:", error);

        try {
          const response = await fetch("/api/streak", {
            method: "GET",
            cache: "no-store",
          });

          if (!response.ok) {
            throw new Error("Unable to load saved account streak");
          }

          const data = await response.json();

          if (!cancelled) {
            setStreak(Math.max(1, Number(data.streak) || 1));
            setFireOn(true);
          }
        } catch (fallbackError) {
          console.error("Streak fallback failed:", fallbackError);
        }
      }
    }

    loadStreak();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = await response.json();

        if (!cancelled && data.profile) {
          setProfileAvatar({
            avatar: data.profile.avatar || "😀",
            profilePhotoUrl: data.profile.profilePhotoUrl || null,
            name: data.profile.name || name,
          });
        }
      } catch (error) {
        console.error("Profile loading failed:", error);
      }
    }

    loadProfile();

    function handleProfileUpdated() {
      loadProfile();
    }

    window.addEventListener("profile-updated", handleProfileUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener("profile-updated", handleProfileUpdated);
    };
  }, [name]);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-5">
      {showIntro && (
        <div className="pd-intro-overlay" role="status" aria-label="Loading Pinoy Daily">
          <div className="pd-intro-content">
            <div className="pd-intro-logo">PD</div>
            <div className="pd-intro-name">Pinoy Daily</div>
            <div className="pd-intro-tagline">Your everyday companion</div>
            <div className="pd-intro-loader" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      )}
      <header className="card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <Link href="/app" className="font-bold text-lg">Pinoy Daily</Link>
          <nav className="flex gap-2 flex-wrap">
            {links.map((l) => {
              const active = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-full px-3 py-1 text-sm ${active ? "bg-emerald-700 text-white" : "bg-gray-100"}`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-sm font-medium">
            <FlameIcon
              color={fireOn ? getFireColor(streak) : "#888888"}
              streak={streak}
            />
            {profileAvatar.name}
          </span>

          <Link
            href="/app/profile"
            aria-label="Edit profile"
            title="Edit Profile"
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-emerald-600 bg-gray-100 text-xl transition hover:scale-105 hover:ring-2 hover:ring-emerald-400"
          >
            {profileAvatar.profilePhotoUrl ? (
              <img
                src={profileAvatar.profilePhotoUrl}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            ) : (
              profileAvatar.avatar || "😀"
            )}
          </Link>
        </div>
      </header>

      <main className="mt-6">{children}</main>
    </div>
  );
}