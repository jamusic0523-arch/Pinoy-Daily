"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/app", label: "Home", short: "Home", icon: "home" },
  { href: "/app/community", label: "Community", short: "FYP", icon: "community" },
  { href: "/app/messages", label: "Messages", short: "Message", icon: "messages" },
  { href: "/app/budget", label: "Budget", short: "Budget", icon: "budget" },
  { href: "/app/habits", label: "To-do & habits", short: "Habits", icon: "habits" },
  { href: "/app/calc", label: "Gas & Commute", short: "Gas", icon: "gas" },
  { href: "/app/sakay", label: "Map Guide", short: "Map", icon: "map" },
  { href: "/app/profile", label: "Profile", short: "Profile", icon: "profile" },
  { href: "/app/settings", label: "Settings", short: "Settings", icon: "settings" },
] as const;

function NavIcon({ name }: { name: (typeof links)[number]["icon"] }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (name === "home") {
    return (
      <svg {...common}>
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    );
  }
  if (name === "budget") {
    return (
      <svg {...common}>
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path d="M3 10h18M7 6V4M17 6V4" />
      </svg>
    );
  }
  if (name === "habits") {
    return (
      <svg {...common}>
        <path d="M9 11.5 11.2 14 15.5 9" />
        <rect x="4" y="3.5" width="16" height="17" rx="2" />
      </svg>
    );
  }
  if (name === "gas") {
    return (
      <svg {...common}>
        <path d="M6 20V6.5A2.5 2.5 0 0 1 8.5 4h5A2.5 2.5 0 0 1 16 6.5V20" />
        <path d="M6 20h10M16 9h2.2a1.8 1.8 0 0 1 1.8 1.8V15a2 2 0 0 0 2 2" />
        <path d="M8.5 8.5h5" />
      </svg>
    );
  }
  if (name === "map") {
    return (
      <svg {...common}>
        <path d="M9 18.5 4 20.5V6.5L9 4.5l6 2 5-2v14l-5 2-6-2Z" />
        <path d="M9 4.5v14M15 6.5v14" />
      </svg>
    );
  }
  if (name === "profile") {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    );
  }
  if (name === "community") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z" />
      </svg>
    );
  }
  if (name === "messages") {
    return (
      <svg {...common}>
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-3.2A7.5 7.5 0 1 1 20 11.5Z" />
        <path d="M8 11h8M8 14h5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" />
    </svg>
  );
}

function isNavActive(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getFireColor(streak: number) {
  const colors = [
    "#FF7A00", "#FFD700", "#00E5FF", "#AA00FF", "#FF4081",
    "#00E676", "#2979FF", "#FF1744", "#FFFFFF", "#FF00FF"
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
        filter: `drop-shadow(0 0 ${tier >= 5 ? 7 : 3}px ${color})`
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(true);
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = useState(false);

  useEffect(() => {
    const initialHeight = window.innerHeight;
    const viewport = window.visualViewport;

    function updateKeyboardState() {
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      const activeElement = document.activeElement;
      const isTextInput =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        (activeElement instanceof HTMLElement && activeElement.isContentEditable);

      const visibleHeight = viewport?.height ?? window.innerHeight;
      const keyboardVisible = initialHeight - visibleHeight > 140;

      setMobileKeyboardOpen(isMobile && isTextInput && keyboardVisible);
    }

    window.addEventListener("resize", updateKeyboardState);
    window.addEventListener("focusin", updateKeyboardState);
    window.addEventListener("focusout", updateKeyboardState);
    viewport?.addEventListener("resize", updateKeyboardState);

    return () => {
      window.removeEventListener("resize", updateKeyboardState);
      window.removeEventListener("focusin", updateKeyboardState);
      window.removeEventListener("focusout", updateKeyboardState);
      viewport?.removeEventListener("resize", updateKeyboardState);
    };
  }, []);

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

  const primaryLinks = links.filter(
    (item) => !["/app/profile", "/app/settings"].includes(item.href),
  );
  const moreLinks = links.filter(
    (item) => item.href === "/app/settings",
  );

  function renderNavLink(item: (typeof links)[number]) {
    const active = isNavActive(pathname, item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileMenuOpen(false)}
        aria-current={active ? "page" : undefined}
        title={sidebarCollapsed ? item.label : undefined}
        className={`pd-side-link ${active ? "is-active" : ""}`}
      >
        <NavIcon name={item.icon} />
        <span>{item.label}</span>
      </Link>
    );
  }

  return (
    <div className={`pd-shell ${sidebarCollapsed ? "pd-sidebar-collapsed" : ""}`}>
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

      <header className="pd-topbar">
        <div className="pd-topbar-brand">
          <button
            type="button"
            className="pd-mobile-menu-button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="More navigation options"
          >
            <svg
              className="pd-hamburger-icon"
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
            >
              <path
                d="M4 6H20 M4 12H20 M4 18H20"
                stroke="#FFFFFF"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            </svg>
          </button>
          <Link href="/app" className="pd-brand-link">Pinoy Daily</Link>
        </div>

        <div className="pd-topbar-user">
          <span className="pd-user-streak">
            <span className="pd-flame">
              {fireOn ? <FlameIcon color={getFireColor(streak)} streak={streak} /> : null}
            </span>
            <span className="pd-user-name">{profileAvatar.name}</span>
          </span>
          <Link
            href="/app/profile"
            aria-label="Edit profile"
            title="Edit Profile"
            className="pd-header-avatar"
          >
            {profileAvatar.profilePhotoUrl ? (
              <img src={profileAvatar.profilePhotoUrl} alt="Profile" />
            ) : (
              profileAvatar.avatar || "😀"
            )}
          </Link>
        </div>
      </header>

      <aside className="pd-sidebar" aria-label="Main navigation">
        <div className="pd-sidebar-heading">
          <span className="pd-sidebar-section-label">MENU</span>
          <button
            type="button"
            className="pd-sidebar-toggle"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? "›" : "‹"}
          </button>
        </div>

        <nav className="pd-sidebar-nav">
          {primaryLinks.map((item) => renderNavLink(item))}
        </nav>

        <div className="pd-sidebar-more">
          <button
            type="button"
            className="pd-sidebar-more-toggle"
            onClick={() => setMoreMenuOpen((value) => !value)}
            aria-expanded={moreMenuOpen}
          >
            <span>More</span>
            <span>{moreMenuOpen ? "−" : "+"}</span>
          </button>
          {moreMenuOpen && (
            <nav className="pd-sidebar-nav pd-sidebar-secondary">
              {moreLinks.map((item) => renderNavLink(item))}
            </nav>
          )}
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="pd-mobile-drawer-layer">
          <button
            type="button"
            className="pd-mobile-drawer-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          />
          <aside className="pd-mobile-drawer" aria-label="Mobile navigation">
            <div className="pd-mobile-drawer-header">
              <Link
                href="/app"
                className="pd-brand-link"
                onClick={() => setMobileMenuOpen(false)}
              >
                Pinoy Daily
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                ×
              </button>
            </div>

            <div className="pd-mobile-drawer-user">
              <Link
                href="/app/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="pd-header-avatar"
              >
                {profileAvatar.profilePhotoUrl ? (
                  <img src={profileAvatar.profilePhotoUrl} alt="Profile" />
                ) : (
                  profileAvatar.avatar || "😀"
                )}
              </Link>
              <div>
                <strong>{profileAvatar.name}</strong>
                <span>View your profile</span>
              </div>
            </div>

            <nav className="pd-sidebar-nav">
              {links.filter((item) => item.href !== "/app/profile").map((item) => renderNavLink(item))}
            </nav>
          </aside>
        </div>
      )}

      <main className="pd-main">{children}</main>

      <nav className={`pd-tabbar${mobileKeyboardOpen ? " pd-tabbar-keyboard-open" : ""}`} aria-label="Primary navigation">
        {[links[0], links[1], links[2]].map((item) => {
          const active = isNavActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={item.label}
            >
              <NavIcon name={item.icon} />
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}