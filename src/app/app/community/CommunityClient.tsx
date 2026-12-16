"use client";

import { FormEvent, useEffect, useState } from "react";

type CommunityImage = {
  id: string;
  url: string;
  sortOrder: number;
};

type CommunityUser = {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  profileVisibility?: string;
};

type CommunityComment = {
  id: string;
  content: string;
  createdAt: string;
  author: CommunityUser;
  replies?: CommunityComment[];
};

type CommunityPost = {
  id: string;
  content: string;
  topic: string | null;
  createdAt: string;
  author: CommunityUser;
  images: CommunityImage[];
  viewerReaction: string | null;
  _count: {
    reactions: number;
    comments: number;
  };
};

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

type ProfileDetailResponse = {
  user: {
    id: string;
    name: string;
    username: string | null;
    avatar: string | null;
    profilePhotoUrl: string | null;
    bio: string | null;
    profileVisibility: string;
    createdAt: string;
  };
  counts: {
    followers: number;
    following: number;
    posts: number;
  };
  relationship: {
    isSelf: boolean;
    isFollowing: boolean;
    hasPendingRequest: boolean;
    canViewContent: boolean;
  };
  posts: Array<{
    id: string;
    content: string;
    topic: string | null;
    visibility: string;
    createdAt: string;
    images: Array<{
      id: string;
      contentType: string;
      sortOrder: number;
    }>;
    myReaction: string | null;
    reactionCount: number;
    commentCount: number;
  }>;
};

type FeedType = "for-you" | "following" | "trending";

const REACTIONS = [
  { type: "like", label: "👍" },
  { type: "love", label: "❤️" },
  { type: "haha", label: "😂" },
  { type: "wow", label: "😮" },
  { type: "sad", label: "😢" },
];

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

export function CommunityClient({ currentUserId }: { currentUserId: string }) {
  const [feed, setFeed] = useState<FeedType>("for-you");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [content, setContent] = useState("");
  const [topic, setTopic] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, CommunityComment[]>>({});
  const [commentText, setCommentText] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const [busyPost, setBusyPost] = useState<string | null>(null);

  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [busyFollowUser, setBusyFollowUser] = useState<string | null>(null);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<ProfileDetailResponse | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{
    id: string;
    name: string;
    username: string | null;
    avatar: string | null;
    profilePhotoUrl?: string | null;
  }>>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  async function loadFollowState() {
    try {
      const response = await fetch("/api/community/follows", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      const nextFollowing = Array.isArray(data.follows)
        ? data.follows.map((f: { user?: { id?: string } }) => f.user?.id).filter(Boolean)
        : [];
      const nextRequested = Array.isArray(data.outgoingRequests)
        ? data.outgoingRequests
            .map((r: { user?: { id?: string } }) => r.user?.id)
            .filter(Boolean)
        : [];
      setFollowingIds(nextFollowing);
      setRequestedIds(nextRequested);
    } catch {
      // ignore background sync errors
    }
  }

  async function loadNotificationsAndRequests() {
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
  }

  async function loadFeed(selectedFeed = feed) {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/community/posts?feed=${selectedFeed}&page=1&limit=15`,
        { cache: "no-store" },
      );
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Unable to load posts.");
      setPosts(data.posts ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load posts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFollowState();
    void loadNotificationsAndRequests();
  }, []);

  useEffect(() => {
    void loadFeed(feed);
  }, [feed]);

  async function toggleFollow(targetUserId: string) {
    if (!targetUserId || targetUserId === currentUserId || busyFollowUser) return;

    setBusyFollowUser(targetUserId);
    setError("");

    const isCurrentlyFollowing = followingIds.includes(targetUserId);
    const isCurrentlyRequested = requestedIds.includes(targetUserId);

    try {
      if (isCurrentlyFollowing || isCurrentlyRequested) {
        const response = await fetch("/api/community/follows", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: targetUserId }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || "Unable to update follow status.");
        }

        setFollowingIds((prev) => prev.filter((id) => id !== targetUserId));
        setRequestedIds((prev) => prev.filter((id) => id !== targetUserId));
      } else {
        const response = await fetch("/api/community/follows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: targetUserId }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || "Unable to follow user.");
        }

        if (data.status === "following") {
          setFollowingIds((prev) => [...new Set([...prev, targetUserId])]);
          setRequestedIds((prev) => prev.filter((id) => id !== targetUserId));
        } else {
          setRequestedIds((prev) => [...new Set([...prev, targetUserId])]);
        }
      }

      if (selectedProfileId === targetUserId) {
        await openProfile(targetUserId);
      }
      if (feed === "following") {
        await loadFeed("following");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update follow status.");
    } finally {
      setBusyFollowUser(null);
    }
  }

  async function handleFollowRequestAction(requestId: string, action: "accept" | "decline") {
    if (busyRequestId) return;
    setBusyRequestId(requestId);
    setError("");

    try {
      const response = await fetch("/api/community/follow-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to update follow request.");
      }

      setFollowRequests((prev) => prev.filter((item) => item.id !== requestId));
      await loadNotificationsAndRequests();
      await loadFollowState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update follow request.");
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

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchingUsers(false);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await fetch("/api/messages/users?q=" + encodeURIComponent(q), { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data.users) ? data.users : Array.isArray(data) ? data : [];
        if (active) {
          setSearchResults(
            list.map((u: {
              id: string;
              name?: string | null;
              username?: string | null;
              avatar?: string | null;
              profilePhotoUrl?: string | null;
            }) => ({
              id: u.id,
              name: u.name || u.username || "User",
              username: u.username ?? null,
              avatar: u.avatar ?? null,
              profilePhotoUrl: u.profilePhotoUrl ?? null,
            }))
          );
        }
      } catch {
        // ignore search errors
      } finally {
        if (active) setSearchingUsers(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  async function openProfile(userId: string) {
    setSelectedProfileId(userId);
    setProfileLoading(true);
    setProfileData(null);

    try {
      const response = await fetch(`/api/community/users/${encodeURIComponent(userId)}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to load profile.");
      }
      setProfileData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load profile.");
      setSelectedProfileId(null);
    } finally {
      setProfileLoading(false);
    }
  }

  function choosePhotos(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files);
    if (selected.length + photos.length > 8) {
      setError("Up to 8 photos only.");
      return;
    }

    if (
      selected.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 4 * 1024 * 1024,
      )
    ) {
      setError("Use JPG, PNG, or WebP photos under 4 MB each.");
      return;
    }

    setError("");
    setPhotos((current) => [...current, ...selected]);
  }

  async function createPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim() && photos.length === 0) {
      setError("Write something or add a photo first.");
      return;
    }

    setPublishing(true);
    setError("");

    try {
      const draftResponse = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, topic: topic.trim() || null }),
      });

      const draftData = await draftResponse.json();
      if (!draftResponse.ok) {
        throw new Error(draftData.error || "Unable to create post.");
      }

      const postId = draftData.post.id;

      for (const photo of photos) {
        const formData = new FormData();
        formData.append("photo", photo);

        const uploadResponse = await fetch(
          `/api/community/posts/${postId}/images`,
          { method: "POST", body: formData },
        );

        const uploadData = await uploadResponse.json();
        if (!uploadResponse.ok) {
          throw new Error(uploadData.error || "Photo upload failed. Your post remains a draft.");
        }
      }

      const publishResponse = await fetch(`/api/community/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "published" }),
      });

      const publishData = await publishResponse.json();
      if (!publishResponse.ok) {
        throw new Error(publishData.error || "Unable to publish post.");
      }

      setContent("");
      setTopic("");
      setPhotos([]);
      setComposerOpen(false);
      setFeed("for-you");
      await loadFeed("for-you");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to publish post.");
    } finally {
      setPublishing(false);
    }
  }

  async function reactToPost(post: CommunityPost, type: string) {
    if (busyPost) return;
    setBusyPost(post.id);

    try {
      const removing = post.viewerReaction === type;
      const response = await fetch(`/api/community/posts/${post.id}/reaction`, {
        method: removing ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        ...(removing ? {} : { body: JSON.stringify({ type }) }),
      });

      if (!response.ok) throw new Error("Reaction could not be saved.");

      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                viewerReaction: removing ? null : type,
                _count: {
                  ...item._count,
                  reactions: Math.max(
                    0,
                    item._count.reactions +
                      (removing ? -1 : post.viewerReaction ? 0 : 1),
                  ),
                },
              }
            : item,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reaction failed.");
    } finally {
      setBusyPost(null);
    }
  }

  async function deletePost(post: CommunityPost) {
    if (busyPost) return;

    const confirmed = window.confirm("Delete this post? This action cannot be undone.");
    if (!confirmed) return;

    setBusyPost(post.id);
    setError("");

    try {
      const response = await fetch(`/api/community/posts/${post.id}`, {
        method: "DELETE",
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to delete post.");
      }

      setPosts((current) => current.filter((item) => item.id !== post.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete post.");
    } finally {
      setBusyPost(null);
    }
  }

  async function toggleComments(postId: string) {
    if (commentsOpen === postId) {
      setCommentsOpen(null);
      return;
    }

    setCommentsOpen(postId);

    if (comments[postId]) return;

    try {
      const response = await fetch(`/api/community/posts/${postId}/comments`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load comments.");

      setComments((current) => ({ ...current, [postId]: data.comments ?? [] }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load comments.");
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!commentText.trim()) return;

    setCommentBusy(true);

    try {
      const response = await fetch(`/api/community/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Unable to add comment.");

      setComments((current) => ({
        ...current,
        [postId]: [...(current[postId] ?? []), data.comment],
      }));
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? { ...post, _count: { ...post._count, comments: post._count.comments + 1 } }
            : post,
        ),
      );
      setCommentText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comment failed.");
    } finally {
      setCommentBusy(false);
    }
  }

  function getFollowLabel(userId: string) {
    if (followingIds.includes(userId)) return "Following";
    if (requestedIds.includes(userId)) return "Requested";
    return "Follow";
  }

  const badgeCount = unreadCount + followRequests.length;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-3 pb-36 pt-4 sm:px-5">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ink)]">Pinoy Community</h1>
          <p className="text-sm text-[var(--ink)]/60">Stories, ideas, and everyday moments.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="rounded-full bg-[var(--leaf)] px-4 py-2 text-sm font-semibold text-white"
          >
            + Create
          </button>
        </div>
      </header>

            <div className="relative z-10 space-y-2">
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--ink)]/15 bg-[var(--paper)] px-3.5 py-2.5 shadow-sm">
          <span className="text-sm text-[var(--ink)]/55">🔍</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search friends or @username..."
            aria-label="Search friends or users"
            className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink)]/45 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="rounded-lg px-2 py-0.5 text-xs font-semibold text-[var(--ink)]/60 hover:bg-[var(--ink)]/5"
            >
              Clear
            </button>
          )}
        </div>

        {searchQuery.trim().length > 0 && (
          <div className="rounded-2xl border border-[var(--ink)]/15 bg-[var(--paper)] p-2 shadow-lg">
            {searchingUsers ? (
              <p className="px-3 py-2 text-xs text-[var(--ink)]/60">Searching people...</p>
            ) : searchResults.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[var(--ink)]/60">No users found for "{searchQuery.trim()}".</p>
            ) : (
              <div className="max-h-60 space-y-1 overflow-y-auto">
                {searchResults.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      void openProfile(person.id);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[var(--ink)]/5"
                  >
                    {person.profilePhotoUrl ? (
                      <img
                        src={
                          person.profilePhotoUrl.startsWith("/api/profile/photo/") || person.profilePhotoUrl.startsWith("http")
                            ? person.profilePhotoUrl
                            : "/api/profile/photo/" +
                              encodeURIComponent(person.id) +
                              "?v=" +
                              encodeURIComponent(person.profilePhotoUrl.split("/").pop() ?? person.profilePhotoUrl)
                        }
                        alt={person.name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ink)]/10 text-sm font-bold text-[var(--ink)]">
                        {person.avatar || person.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--ink)]">{person.name}</p>
                      {person.username && (
                        <p className="truncate text-xs text-[var(--ink)]/60">@{person.username}</p>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[var(--leaf)]">View</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

<nav className="grid grid-cols-3 rounded-2xl border border-[var(--ink)]/10 bg-[var(--paper)] p-1">
        {([
          ["for-you", "For You"],
          ["following", "Following"],
          ["trending", "Trending"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFeed(value)}
            className={`rounded-xl px-2 py-3 text-sm font-semibold ${
              feed === value
                ? "bg-[var(--leaf)] text-white"
                : "text-[var(--ink)]/65"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-600">
          {error}
          <button className="ml-2 underline" onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-[var(--ink)]/60">Loading community...</div>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ink)]/10 bg-[var(--paper)] px-5 py-12 text-center">
          <p className="font-semibold text-[var(--ink)]">No posts yet</p>
          <p className="mt-1 text-sm text-[var(--ink)]/60">Be the first to share something with the community.</p>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="relative z-10 mt-4 mb-6 rounded-full bg-[var(--leaf)] px-5 py-2.5 text-sm font-semibold text-white touch-manipulation"
          >
            Create a post
          </button>
        </div>
      ) : (
        <section className="space-y-4">
          {posts.map((post) => {
            const isOwnPost = post.author.id === currentUserId;
            const followLabel = getFollowLabel(post.author.id);

            return (
              <article key={post.id} className="relative z-0 overflow-hidden rounded-2xl border border-[var(--ink)]/10 bg-[var(--paper)] shadow-sm touch-manipulation">
                <div className="flex items-center gap-3 p-4">
                  <button
                    type="button"
                    onClick={() => void openProfile(post.author.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {post.author.avatar ? (
                      <img src={post.author.avatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--leaf)]/15 font-bold text-[var(--leaf)]">
                        {post.author.name?.charAt(0)?.toUpperCase() || "P"}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--ink)] hover:underline">
                        {post.author.name}
                      </p>
                      <p className="text-xs text-[var(--ink)]/55">
                        {post.author.username ? `@${post.author.username} \u00b7 ` : ""}
                        {timeAgo(post.createdAt)}
                      </p>
                    </div>
                  </button>

                  {!isOwnPost && (
                    <button
                      type="button"
                      disabled={busyFollowUser === post.author.id}
                      onClick={() => void toggleFollow(post.author.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                        followLabel === "Following"
                          ? "border border-[var(--ink)]/20 bg-[var(--ink)]/5 text-[var(--ink)]"
                          : followLabel === "Requested"
                            ? "border border-amber-500/30 bg-amber-500/10 text-amber-700"
                            : "bg-[var(--leaf)] text-white"
                      }`}
                    >
                      {busyFollowUser === post.author.id ? "..." : followLabel}
                    </button>
                  )}

                  {post.topic && (
                    <span className="rounded-full bg-[var(--leaf)]/10 px-3 py-1 text-xs font-medium text-[var(--leaf)]">
                      {post.topic}
                    </span>
                  )}

                  {isOwnPost && (
                    <button
                      type="button"
                      disabled={busyPost === post.id}
                      onClick={() => void deletePost(post)}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      {busyPost === post.id ? "Deleting..." : "Delete"}
                    </button>
                  )}
                </div>

                {post.content && (
                  <p className="whitespace-pre-wrap break-words px-4 pb-3 text-sm leading-6 text-[var(--ink)]">
                    {post.content}
                  </p>
                )}

                {post.images.length > 0 && (
                  <div className={`grid gap-1 ${post.images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                    {post.images.map((image) => (
                      <img
                        key={image.id}
                        src={image.url}
                        alt="Community post"
                        loading="lazy"
                        className={`w-full object-cover ${post.images.length === 1 ? "max-h-[520px]" : "h-48 sm:h-60"}`}
                      />
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between px-4 py-3 text-xs text-[var(--ink)]/55">
                  <span>{post._count.reactions} reactions</span>
                  <button onClick={() => void toggleComments(post.id)}>
                    {post._count.comments} comments
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1 border-t border-[var(--ink)]/10 px-3 py-2">
                  {REACTIONS.map((reaction) => (
                    <button
                      key={reaction.type}
                      disabled={busyPost === post.id}
                      onClick={() => void reactToPost(post, reaction.type)}
                      className={`rounded-xl px-3 py-2 text-sm ${
                        post.viewerReaction === reaction.type
                          ? "bg-[var(--leaf)]/15"
                          : "hover:bg-[var(--ink)]/5"
                      }`}
                      title={reaction.type}
                    >
                      {reaction.label}
                    </button>
                  ))}
                  <button
                    onClick={() => void toggleComments(post.id)}
                    className="ml-auto rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink)]/70 hover:bg-[var(--ink)]/5"
                  >
                    Comment
                  </button>
                </div>

                {commentsOpen === post.id && (
                  <div className="space-y-3 border-t border-[var(--ink)]/10 p-4">
                    {(comments[post.id] ?? []).map((comment) => (
                      <div key={comment.id} className="text-sm">
                        <p className="font-semibold text-[var(--ink)]">{comment.author.name}</p>
                        <p className="whitespace-pre-wrap text-[var(--ink)]/80">{comment.content}</p>
                        {comment.replies?.map((reply) => (
                          <div key={reply.id} className="ml-5 mt-2 border-l-2 border-[var(--leaf)]/20 pl-3">
                            <p className="font-semibold text-[var(--ink)]">{reply.author.name}</p>
                            <p className="whitespace-pre-wrap text-[var(--ink)]/80">{reply.content}</p>
                          </div>
                        ))}
                      </div>
                    ))}

                    <form onSubmit={(event) => void submitComment(event, post.id)} className="flex gap-2">
                      <input
                        value={commentsOpen === post.id ? commentText : ""}
                        onChange={(event) => setCommentText(event.target.value)}
                        placeholder="Write a comment..."
                        maxLength={2000}
                        className="min-w-0 flex-1 rounded-full border border-[var(--ink)]/15 bg-transparent px-4 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--leaf)]"
                      />
                      <button
                        disabled={commentBusy || !commentText.trim()}
                        className="rounded-full bg-[var(--leaf)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {notificationsOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[88dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-3xl bg-[var(--paper)] p-5 pb-[calc(24px+env(safe-area-inset-bottom))] sm:rounded-3xl">
            <div className="sticky top-0 z-10 -mx-5 -mt-5 flex flex-col gap-3 border-b border-[var(--ink)]/10 bg-[var(--paper)] px-5 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[var(--ink)]">Notifications</h2>
                <p className="text-xs text-[var(--ink)]/55">Follow requests and recent activity</p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markingAllRead}
                    onClick={() => void markAllNotificationsRead()}
                    className="text-xs font-semibold text-[var(--leaf)] hover:underline disabled:opacity-50"
                  >
                    {markingAllRead ? "Marking..." : "Mark all read"}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={() => setNotificationsOpen(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg text-[var(--ink)]/60 hover:bg-[var(--ink)]/5"
                >
                  ×
                </button>
              </div>
            </div>            <div className="space-y-2">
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
                      <button
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          void openProfile(req.sender.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-semibold text-[var(--ink)]">
                          {req.sender.name}
                        </p>
                        <p className="text-xs text-[var(--ink)]/55">
                          {req.sender.username ? `@${req.sender.username} \u00b7 ` : ""}
                          {timeAgo(req.createdAt)}
                        </p>
                      </button>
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

      {selectedProfileId && (
        <div className="space-y-4 pb-24">
          <div className="space-y-4 rounded-2xl border border-[var(--ink)]/10 bg-[var(--paper)] p-5">
            <div className="flex items-center gap-3 border-b border-[var(--ink)]/10 pb-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedProfileId(null);
                  setProfileData(null);
                }}
                className="rounded-xl border border-[var(--ink)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--ink)]/5"
              >
                Back
              </button>
              <h2 className="text-lg font-bold text-[var(--ink)]">Profile</h2>
            </div>

            {profileLoading || !profileData ? (
              <div className="py-10 text-center text-sm text-[var(--ink)]/60">
                Loading profile...
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {profileData.user.profilePhotoUrl ? (
                      <img
                        src={
                          profileData.user.profilePhotoUrl.startsWith("/api/profile/photo/") ||
                          profileData.user.profilePhotoUrl.startsWith("http")
                            ? profileData.user.profilePhotoUrl
                            : "/api/profile/photo/" +
                              encodeURIComponent(profileData.user.id) +
                              "?v=" +
                              encodeURIComponent(
                                profileData.user.profilePhotoUrl.split("/").pop() ??
                                  profileData.user.profilePhotoUrl,
                              )
                        }
                        alt={profileData.user.name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                        className="h-14 w-14 rounded-full object-cover"
                      />
                    ) : profileData.user.avatar ? (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--leaf)]/15 text-xl font-bold text-[var(--leaf)]">
                        {profileData.user.avatar}
                      </div>
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--leaf)]/15 text-lg font-bold text-[var(--leaf)]">
                        {profileData.user.name?.charAt(0)?.toUpperCase() || "P"}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-base font-bold text-[var(--ink)]">
                      {profileData.user.name}
                    </p>
                    <p className="text-xs text-[var(--ink)]/60">
                      {profileData.user.username ? `@${profileData.user.username} \u00b7 ` : ""}
                      <span className="capitalize">{profileData.user.profileVisibility}</span> profile
                    </p>
                  </div>

                  {!profileData.relationship.isSelf && (
                    <button
                      type="button"
                      disabled={busyFollowUser === profileData.user.id}
                      onClick={() => void toggleFollow(profileData.user.id)}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                        profileData.relationship.isFollowing
                          ? "border border-[var(--ink)]/20 bg-[var(--ink)]/5 text-[var(--ink)]"
                          : profileData.relationship.hasPendingRequest
                            ? "border border-amber-500/30 bg-amber-500/10 text-amber-700"
                            : "bg-[var(--leaf)] text-white"
                      }`}
                    >
                      {busyFollowUser === profileData.user.id
                        ? "..."
                        : profileData.relationship.isFollowing
                          ? "Following"
                          : profileData.relationship.hasPendingRequest
                            ? "Requested"
                            : "Follow"}
                    </button>
                  )}
                </div>

                {profileData.user.bio && (
                  <p className="whitespace-pre-wrap text-sm text-[var(--ink)]/85">
                    {profileData.user.bio}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--ink)]/10 p-3 text-center">
                  <div>
                    <p className="text-base font-bold text-[var(--ink)]">
                      {profileData.counts.followers}
                    </p>
                    <p className="text-xs text-[var(--ink)]/60">Followers</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-[var(--ink)]">
                      {profileData.counts.following}
                    </p>
                    <p className="text-xs text-[var(--ink)]/60">Following</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-[var(--ink)]">
                      {profileData.counts.posts}
                    </p>
                    <p className="text-xs text-[var(--ink)]/60">Posts</p>
                  </div>
                </div>

                {!profileData.relationship.canViewContent ? (
                  <div className="rounded-2xl border border-[var(--ink)]/10 px-4 py-8 text-center">
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      This profile is private
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink)]/60">
                      {profileData.relationship.hasPendingRequest
                        ? "Follow request pending approval."
                        : "Send a follow request to view their posts and photos."}
                    </p>
                  </div>
                ) : profileData.posts.length === 0 ? (
                  <p className="rounded-2xl border border-[var(--ink)]/10 px-4 py-6 text-center text-sm text-[var(--ink)]/60">
                    No visible posts yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {profileData.posts.map((p) => (
                      <div
                        key={p.id}
                        className="space-y-2 rounded-2xl border border-[var(--ink)]/10 p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs text-[var(--ink)]/55">
                          <span>{timeAgo(p.createdAt)}</span>
                          {p.topic && (
                            <span className="rounded-full bg-[var(--leaf)]/10 px-2.5 py-0.5 font-medium text-[var(--leaf)]">
                              {p.topic}
                            </span>
                          )}
                        </div>
                        {p.content && (
                          <p className="whitespace-pre-wrap text-sm text-[var(--ink)]">
                            {p.content}
                          </p>
                        )}
                        {p.images.length > 0 && (
                          <div className={`grid gap-1 ${p.images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                            {p.images.map((img) => (
                              <img
                                key={img.id}
                                src={`/api/community/images/${img.id}`}
                                alt="Profile post"
                                loading="lazy"
                                className="h-44 w-full rounded-lg object-cover"
                              />
                            ))}
                          </div>
                        )}
                        <div className="flex gap-4 text-xs text-[var(--ink)]/60">
                          <span>{p.reactionCount} reactions</span>
                          <span>{p.commentCount} comments</span>
                        </div>
                      </div>
                    ))}

            </div>
            )}
          </div>
            )}
        </div>
      </div>
      )}

      {composerOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={createPost}
            className="max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl bg-[var(--paper)] p-5 pb-[calc(24px+env(safe-area-inset-bottom))] sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--ink)]">Create a post</h2>
              <button type="button" onClick={() => setComposerOpen(false)} className="text-xl text-[var(--ink)]/60">✕</button>
            </div>

            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="What's on your mind?"
              maxLength={5000}
              rows={5}
              className="w-full resize-y rounded-2xl border border-[var(--ink)]/15 bg-transparent p-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--leaf)]"
            />

            <input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              placeholder="Topic (optional)"
              maxLength={40}
              className="w-full rounded-xl border border-[var(--ink)]/15 bg-transparent px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--leaf)]"
            />

            <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[var(--leaf)]/50 px-4 py-4 text-sm font-medium text-[var(--leaf)]">
              + Add photos (up to 8)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(event) => choosePhotos(event.target.files)}
              />
            </label>

            {previews.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {previews.map((preview, index) => (
                  <div key={preview} className="relative">
                    <img src={preview} alt="" className="h-20 w-full rounded-lg object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}
                      className="absolute -right-1 -top-1 rounded-full bg-black/75 px-2 py-1 text-xs text-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              disabled={publishing}
              className="w-full rounded-full bg-[var(--leaf)] py-3 font-semibold text-white disabled:opacity-50"
            >
              {publishing ? "Publishing..." : "Publish post"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
