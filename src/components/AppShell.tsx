"use client";


import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme, type ThemeMode } from "@/components/ThemeProvider";

const links = [
  { href: "/app", label: "Home" },
  { href: "/app/budget", label: "Budget" },
  { href: "/app/habits", label: "To-do & habits" },
  { href: "/app/calc", label: "Gas & Commute" },
  { href: "/app/sakay", label: "Map Guide" }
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
  const { mode, setMode } = useTheme();

  useEffect(() => {
    function getManilaDateKey(date: Date) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(date);

      const year = parts.find((part) => part.type === "year")?.value;
      const month = parts.find((part) => part.type === "month")?.value;
      const day = parts.find((part) => part.type === "day")?.value;

      return `${year}-${month}-${day}`;
    }

    const today = getManilaDateKey(new Date());
    const lastOpen = localStorage.getItem("lastOpen");
    let savedStreak = Number.parseInt(localStorage.getItem("streak") || "1", 10);
    let showFire = true;

    if (!Number.isFinite(savedStreak) || savedStreak < 1) {
      savedStreak = 1;
    }

    if (!lastOpen) {
      savedStreak = 1;
    } else {
      let previousDate = lastOpen;

      // Convert the old date format to the new Philippine date format.
      if (!/^\d{4}-\d{2}-\d{2}$/.test(lastOpen)) {
        const oldDate = new Date(lastOpen);
        previousDate = Number.isNaN(oldDate.getTime())
          ? ""
          : getManilaDateKey(oldDate);
      }

      if (previousDate) {
        const todayUTC = Date.parse(`${today}T00:00:00Z`);
        const previousUTC = Date.parse(`${previousDate}T00:00:00Z`);
        const diffDays = Math.floor(
          (todayUTC - previousUTC) / (1000 * 60 * 60 * 24)
        );

        if (diffDays === 1) {
          savedStreak += 1;
        } else if (diffDays >= 4 && diffDays <= 5) {
          showFire = false;
        } else if (diffDays >= 6 || diffDays < 0) {
          savedStreak = 1;
        }
        // Gaps of 2–5 days preserve the existing streak.
        // Opening on the same day never increments twice.
      } else {
        savedStreak = 1;
      }
    }

    localStorage.setItem("streak", String(savedStreak));
    localStorage.setItem("lastOpen", today);
    localStorage.setItem("fireOn", String(showFire));

    setStreak(savedStreak);
    setFireOn(true);
  }, []);

  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-5">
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
          <select
            aria-label="Theme preference"
            value={mode}
            onChange={(event) => setMode(event.target.value as ThemeMode)}
            className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
          >
            <option value="auto">Automatic</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
          <span className="text-sm">{<FlameIcon color={fireOn ? getFireColor(streak) : "#888888"} streak={streak} />} {name}</span>
          <button onClick={logout} className="text-sm border rounded-full px-3 py-1">Logout</button>
        </div>
      </header>
      <main className="mt-6">{children}</main>
    </div>
  );
}