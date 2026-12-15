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

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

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
    void loadFeed(feed);
  }, [feed]);

  function choosePhotos(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files);
    if (selected.length + photos.length > 8) {
      setError("Up to 8 photos only.");
      return;
    }

    if (selected.some((file) =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 4 * 1024 * 1024
    )) {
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

      setPosts((current) => current.map((item) =>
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
      ));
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
      setPosts((current) => current.map((post) =>
        post.id === postId
          ? { ...post, _count: { ...post._count, comments: post._count.comments + 1 } }
          : post,
      ));
      setCommentText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comment failed.");
    } finally {
      setCommentBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-3 pb-28 pt-4 sm:px-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ink)]">Pinoy Community</h1>
          <p className="text-sm text-[var(--ink)]/60">Stories, ideas, and everyday moments.</p>
        </div>
        <button
          onClick={() => setComposerOpen(true)}
          className="rounded-full bg-[var(--leaf)] px-4 py-2 text-sm font-semibold text-white"
        >
          + Create
        </button>
      </header>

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
            onClick={() => setComposerOpen(true)}
            className="mt-4 rounded-full bg-[var(--leaf)] px-5 py-2 text-sm font-semibold text-white"
          >
            Create a post
          </button>
        </div>
      ) : (
        <section className="space-y-4">
          {posts.map((post) => (
            <article key={post.id} className="overflow-hidden rounded-2xl border border-[var(--ink)]/10 bg-[var(--paper)] shadow-sm">
              <div className="flex items-center gap-3 p-4">
                {post.author.avatar ? (
                  <img src={post.author.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--leaf)]/15 font-bold text-[var(--leaf)]">
                    {post.author.name?.charAt(0)?.toUpperCase() || "P"}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--ink)]">{post.author.name}</p>
                  <p className="text-xs text-[var(--ink)]/55">
                    {post.author.username ? `@${post.author.username} · ` : ""}
                    {timeAgo(post.createdAt)}
                  </p>
                </div>
                {post.topic && (
                  <span className="rounded-full bg-[var(--leaf)]/10 px-3 py-1 text-xs font-medium text-[var(--leaf)]">
                    {post.topic}
                  </span>
                )}
                {post.author.id === currentUserId && (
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
          ))}
        </section>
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