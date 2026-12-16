"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type NavItem = {
  href?: string;
  action?: "notifications";
  label: string;
  short: string;
  icon:
    | "home"
    | "community"
    | "messages"
    | "notifications"
    | "budget"
    | "habits"
    | "gas"
    | "map"
    | "profile"
    | "settings";
};

const links: readonly NavItem[] = [
  { href: "/app", label: "Home", short: "Home", icon: "home" },
  { href: "/app/community", label: "Community", short: "FYP", icon: "community" },
  { href: "/app/messages", label: "Messages", short: "Message", icon: "messages" },
  { action: "notifications", label: "Notifications", short: "Notif", icon: "notifications" },
  { href: "/app/budget", label: "Budget", short: "Budget", icon: "budget" },
  { href: "/app/habits", label: "To-do & habits", short: "Habits", icon: "habits" },
  { href: "/app/calc", label: "Gas & Commute", short: "Gas", icon: "gas" },
  { href: "/app/sakay", label: "Map Guide", short: "Map", icon: "map" },
  { href: "/app/profile", label: "Profile", short: "Profile", icon: "profile" },
  { href: "/app/settings", label: "Settings", short: "Settings", icon: "settings" },
];

type FollowRequestItem = {
  id: string;
  status: string;
  createdAt: string;
  sender: {
    id: string;
    name: string;
    username: string | null;
    avatar: string | null;
    profilePhotoUrl?: string | null;
    profileVisibility?: string;
  };
};

type NotificationItem = {
  id: string;
  type: "new_follower" | "follow_request" | "accepted_request" | string;
  readAt: string | null;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    username: string | null;
    avatar: string | null;
    profilePhotoUrl?: string | null;
  };
};

function timeAgo(value: string) {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function formatNotificationText(item: NotificationItem) {
  const actorName = item.actor.name || "Someone";
  if (item.type === "new_follower") {
    return `${actorName} started following you.`;
  }
  if (item.type === "follow_request") {
    return `${actorName} requested to follow your private profile.`;
  }
  if (item.type === "accepted_request") {
    return `${actorName} accepted your follow request.`;
  }
  return `${actorName} interacted with your community activity.`;
}

function NavIcon({ name }: { name: NavItem["icon"] }) {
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
  if (name === "notifications") {
    return (
      <svg {...common}>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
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

function isNavActive(pathname: string, href?: string) {
  if (!href) return false;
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

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const loadNotificationsAndRequests = useCallback(async () => {
    try {
      const [notifRes, reqRes] = await Promise.all([
        fetch("/api/community/notifications", { cache: "no-store" }),
        fetch("/api/community/follow-requests", { cache: "no-store" }),
      ]);

      if (notifRes.ok) {
        const notifData = await notifRes.json();
        setNotifications(notifData.notifications ?? []);
        setUnreadCount(Number(notifData.unreadCount ?? 0));
      }

      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setFollowRequests(reqData.requests ?? []);
      }
    } catch {
      // ignore background sync errors
    }
  }, []);

  useEffect(() => {
    void loadNotificationsAndRequests();
  }, [loadNotificationsAndRequests, pathname]);

  async function handleFollowRequestAction(requestId: string, action: "accept" | "decline") {
    if (busyRequestId) return;
    setBusyRequestId(requestId);

    try {
      const response = await fetch("/api/community/follow-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      if (response.ok) {
        setFollowRequests((prev) => prev.filter((item) => item.id !== requestId));
        await loadNotificationsAndRequests();
      }
    } finally {
      setBusyRequestId(null);
    }
  }

  async function markAllNotificationsRead() {
    if (markingAllRead) return;
    setMarkingAllRead(true);
    try {
      const response = await fetch("/api/community/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (response.ok) {
        const nowIso = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) => (n.readAt ? n : { ...n, readAt: nowIso })),
        );
        setUnreadCount(0);
      }
    } finally {
      setMarkingAllRead(false);
    }
  }

  async function markSingleNotificationRead(notificationId: string) {
    try {
      const response = await fetch("/api/community/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      if (response.ok) {
        const nowIso = new Date().toISOString();
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId && !n.readAt ? { ...n, readAt: nowIso } : n,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // ignore
    }
  }

  const badgeCount = unreadCount + followRequests.length;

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
    (item) => item.href !== "/app/profile" && item.href !== "/app/settings",
  );
  const moreLinks = links.filter(
    (item) => item.href === "/app/settings",
  );

  function renderNavLink(item: NavItem) {
    const key = item.href ?? item.action ?? item.label;

    if (item.action === "notifications") {
      return (
        <button
          key={key}
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setNotificationsOpen(true);
            void loadNotificationsAndRequests();
          }}
          title={sidebarCollapsed ? item.label : undefined}
          className="pd-side-link"
        >
          <NavIcon name={item.icon} />
          <span>{item.label}</span>
          {badgeCount > 0 && (
            <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
              {badgeCount}
            </span>
          )}
        </button>
      );
    }

    const active = isNavActive(pathname, item.href);

    return (
      <Link
        key={key}
        href={item.href!}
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
        {[links[0], links[1], links[2], links[3]].map((item) => {
          if (item.action === "notifications") {
            return (
              <button
                key="notif-tab"
                type="button"
                onClick={() => {
                  setNotificationsOpen(true);
                  void loadNotificationsAndRequests();
                }}
                aria-label={item.label}
                className="relative"
              >
                <NavIcon name={item.icon} />
                <span>{item.short}</span>
                {badgeCount > 0 && (
                  <span className="absolute right-2 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          }

          const active = isNavActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href!}
              aria-current={active ? "page" : undefined}
              aria-label={item.label}
            >
              <NavIcon name={item.icon} />
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>

      {notificationsOpen && (
          <section className="card space-y-5 p-5 pb-24">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--ink)]/10 pb-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="rounded-xl border border-[var(--ink)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--ink)]/5"
                >
                  Back
                </button>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]/55">
                    Activity
                  </p>
                  <h2 className="text-xl font-bold text-[var(--ink)]">
                    Notifications &amp; Follow Requests
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void markNotificationsRead({ markAll: true })}
                className="rounded-xl border border-[var(--ink)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--ink)]/80 hover:bg-[var(--ink)]/5"
              >
                Mark all read
              </button>
            </div>

            {notifError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
                {notifError}
              </p>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]/65">
                  Pending Follow Requests ({followRequests.length})
                </h3>
              </div>

              {notifLoading ? (
                <div className="rounded-2xl border border-[var(--ink)]/10 p-4 text-xs text-[var(--ink)]/60">
                  Loading follow requests...
                </div>
              ) : followRequests.length === 0 ? (
                <div className="rounded-2xl border border-[var(--ink)]/10 p-4 text-xs text-[var(--ink)]/60">
                  No pending follow requests.
                </div>
              ) : (
                <div className="space-y-2">
                  {followRequests.map((reqItem) => {
                    const display = reqItem.requester.name || reqItem.requester.username || "User";
                    return (
                      <div
                        key={reqItem.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--ink)]/10 p-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ink)]/15 bg-[var(--ink)]/5 text-lg">
                            {reqItem.requester.profilePhotoUrl ? (
                              <img
                                src={reqItem.requester.profilePhotoUrl}
                                alt={display}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              reqItem.requester.avatar || "😀"
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--ink)]">
                              {display}
                            </p>
                            <p className="truncate text-xs text-[var(--ink)]/60">
                              @{reqItem.requester.username || "user"} wants to follow you
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={notifActionId === reqItem.id}
                            onClick={() => void handleFollowRequestDecision(reqItem.id, "accept")}
                            className="rounded-xl bg-[var(--leaf)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            disabled={notifActionId === reqItem.id}
                            onClick={() => void handleFollowRequestDecision(reqItem.id, "decline")}
                            className="rounded-xl border border-[var(--ink)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--ink)] disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]/65">
                Recent Activity
              </h3>

              {notifLoading ? (
                <div className="rounded-2xl border border-[var(--ink)]/10 p-4 text-xs text-[var(--ink)]/60">
                  Loading notifications...
                </div>
              ) : notifications.length === 0 ? (
                <div className="rounded-2xl border border-[var(--ink)]/10 p-4 text-xs text-[var(--ink)]/60">
                  No notifications yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {notifications.map((item) => {
                    const actorName = item.actor.name || item.actor.username || "Someone";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void markNotificationsRead({ notificationId: item.id })}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          item.readAt
                            ? "border-[var(--ink)]/10 bg-transparent opacity-80"
                            : "border-[var(--leaf)]/35 bg-[var(--leaf)]/10"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--ink)]/15 bg-[var(--ink)]/5 text-lg">
                            {item.actor.profilePhotoUrl ? (
                              <img
                                src={item.actor.profilePhotoUrl}
                                alt={actorName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              item.actor.avatar || "😀"
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--ink)]">
                              {formatNotificationText(item)}
                            </p>
                            <p className="text-xs text-[var(--ink)]/55">
                              {new Date(item.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        {!item.readAt && (
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--leaf)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="text-xl text-[var(--ink)]/60"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]/60">
                Pending Follow Requests ({followRequests.length})
              </h3>
              {followRequests.length === 0 ? (
                <p className="rounded-xl border border-[var(--ink)]/10 px-3 py-2.5 text-xs text-[var(--ink)]/60">
                  No pending follow requests.
                </p>
              ) : (
                <div className="space-y-2">
                  {followRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ink)]/10 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--ink)]">
                          {req.sender.name}
                        </p>
                        <p className="text-xs text-[var(--ink)]/55">
                          {req.sender.username ? `@${req.sender.username} · ` : ""}
                          {timeAgo(req.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyRequestId === req.id}
                          onClick={() => void handleFollowRequestAction(req.id, "accept")}
                          className="rounded-full bg-[var(--leaf)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyRequestId === req.id}
                          onClick={() => void handleFollowRequestAction(req.id, "decline")}
                          className="rounded-full border border-[var(--ink)]/20 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--ink)]/5 disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]/60">
                Recent Activity
              </h3>
              {notifications.length === 0 ? (
                <p className="rounded-xl border border-[var(--ink)]/10 px-3 py-3 text-xs text-[var(--ink)]/60">
                  No notifications yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!item.readAt) {
                          void markSingleNotificationRead(item.id);
                        }
                      }}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                        item.readAt
                          ? "border-[var(--ink)]/10 bg-transparent"
                          : "border-[var(--leaf)]/30 bg-[var(--leaf)]/5"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[var(--ink)]">
                          {formatNotificationText(item)}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ink)]/55">
                          {timeAgo(item.createdAt)}
                        </p>
                      </div>
                      {!item.readAt && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--leaf)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}