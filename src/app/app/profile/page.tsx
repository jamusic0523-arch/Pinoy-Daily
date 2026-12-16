"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Cropper, { type Area } from "react-easy-crop";

const avatars = [
  "\u{1F600}", "\u{1F60E}", "\u{1F60A}", "\u{1F973}",
  "\u{1F917}", "\u{1F436}", "\u{1F431}", "\u{1F98A}",
  "\u{1F984}", "\u{1F43C}", "\u{1F989}", "\u{1F981}",
];

const MAX_PHOTO_SIZE = 4 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

type ProfileStats = {
  postsCount: number;
  followersCount: number;
  followingCount: number;
  profileVisibility: "public" | "private" | string;
};

type UserPostItem = {
  id: string;
  content: string;
  topic: string | null;
  createdAt: string;
  images: Array<{ id: string; url: string }>;
  _count?: {
    reactions?: number;
    comments?: number;
  };
};

function loadCropImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function createCroppedPhoto(
  imageSrc: string,
  crop: Area,
  rotation: number
): Promise<Blob> {
  const image = await loadCropImage(imageSrc);
  const radians = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));

  const rotatedWidth = image.naturalWidth * cos + image.naturalHeight * sin;
  const rotatedHeight = image.naturalWidth * sin + image.naturalHeight * cos;

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to edit this photo.");

  canvas.width = Math.round(rotatedWidth);
  canvas.height = Math.round(rotatedHeight);

  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(radians);
  context.drawImage(
    image,
    -image.naturalWidth / 2,
    -image.naturalHeight / 2
  );

  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = Math.round(crop.width);
  croppedCanvas.height = Math.round(crop.height);

  const croppedContext = croppedCanvas.getContext("2d");
  if (!croppedContext) throw new Error("Unable to finish editing this photo.");

  croppedContext.drawImage(
    canvas,
    Math.round(crop.x),
    Math.round(crop.y),
    Math.round(crop.width),
    Math.round(crop.height),
    0,
    0,
    croppedCanvas.width,
    croppedCanvas.height
  );

  return new Promise((resolve, reject) => {
    croppedCanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Unable to process photo."))),
      "image/jpeg",
      0.92
    );
  });
}

export default function ProfilePage() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState(avatars[0]);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [stats, setStats] = useState<ProfileStats>({
    postsCount: 0,
    followersCount: 0,
    followingCount: 0,
    profileVisibility: "public",
  });
  const [myPosts, setMyPosts] = useState<UserPostItem[]>([]);
  const [editing, setEditing] = useState(false);

  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [processingCrop, setProcessingCrop] = useState(false);
  const [removeProfilePhoto, setRemoveProfilePhoto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfileAndPosts() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load profile");

        const data = await response.json();
        if (!active) return;

        const uid: string | null = data.profile?.id ?? null;
        setUserId(uid);
        setName(data.profile?.name ?? "");
        setUsername(data.profile?.username ?? "");
        setBio(data.profile?.bio ?? "");
        setAvatar(data.profile?.avatar ?? avatars[0]);
        setProfilePhotoUrl(data.profile?.profilePhotoUrl ?? null);
        setStats({
          postsCount: Number(data.stats?.postsCount ?? 0),
          followersCount: Number(data.stats?.followersCount ?? 0),
          followingCount: Number(data.stats?.followingCount ?? 0),
          profileVisibility: data.profile?.profileVisibility ?? "public",
        });

        if (uid) {
          const detailRes = await fetch(
            `/api/community/users/${encodeURIComponent(uid)}`,
            { cache: "no-store" },
          );
          if (detailRes.ok && active) {
            const detailData = await detailRes.json();
            if (detailData.counts) {
              setStats((prev) => ({
                ...prev,
                postsCount: Number(detailData.counts.posts ?? prev.postsCount),
                followersCount: Number(detailData.counts.followers ?? prev.followersCount),
                followingCount: Number(detailData.counts.following ?? prev.followingCount),
              }));
            }
          }

          const postsRes = await fetch("/api/community/posts?feed=for-you&limit=40", {
            cache: "no-store",
          });
          if (postsRes.ok && active) {
            const postsData = await postsRes.json();
            const filtered = Array.isArray(postsData.posts)
              ? postsData.posts.filter((p: UserPostItem & { author?: { id?: string } }) => p.author?.id === uid)
              : [];
            setMyPosts(filtered);
            setStats((prev) => ({
              ...prev,
              postsCount: Math.max(prev.postsCount, filtered.length),
            }));
          }
        }
      } catch {
        if (active) {
          setMessage("Unable to load your profile. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfileAndPosts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (cropImageUrl) URL.revokeObjectURL(cropImageUrl);
    };
  }, [cropImageUrl]);

  function handlePhotoSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setMessage("Only JPG, PNG, and WebP photos are supported.");
      return;
    }

    if (file.size === 0 || file.size > MAX_PHOTO_SIZE) {
      setMessage("Photo must be smaller than 4 MB.");
      return;
    }

    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setCroppedAreaPixels(null);
    setCropImageUrl(URL.createObjectURL(file));
    setCropOpen(true);
    setMessage("");
  }

  async function applyPhotoCrop() {
    if (!cropImageUrl || !croppedAreaPixels) {
      setMessage("Please wait for the photo editor to finish loading.");
      return;
    }

    setProcessingCrop(true);
    try {
      const blob = await createCroppedPhoto(
        cropImageUrl,
        croppedAreaPixels,
        rotation
      );
      const editedFile = new File(
        [blob],
        `profile-photo-${Date.now()}.jpg`,
        { type: "image/jpeg" }
      );

      setSelectedPhoto(editedFile);
      setPreviewUrl(URL.createObjectURL(editedFile));
      setRemoveProfilePhoto(false);
      setCropOpen(false);
      setCropImageUrl(null);
      setCroppedAreaPixels(null);
      setMessage("Photo preview ready. Save your profile to apply it.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to edit this photo."
      );
    } finally {
      setProcessingCrop(false);
    }
  }

  function cancelPhotoCrop() {
    setCropOpen(false);
    setCropImageUrl(null);
    setCroppedAreaPixels(null);
  }

  function chooseAvatar(item: string) {
    setAvatar(item);
    setSelectedPhoto(null);
    setPreviewUrl(null);

    if (profilePhotoUrl) {
      setRemoveProfilePhoto(true);
      setProfilePhotoUrl(null);
    }

    setMessage("");
  }

  function removePhoto() {
    setSelectedPhoto(null);
    setPreviewUrl(null);
    setProfilePhotoUrl(null);
    setRemoveProfilePhoto(true);
    setMessage("Profile photo will be removed when you save.");
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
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
          bio,
          avatar,
          removeProfilePhoto: removeProfilePhoto && !selectedPhoto,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to save profile");
      }

      if (selectedPhoto) {
        const formData = new FormData();
        formData.append("photo", selectedPhoto);

        const uploadResponse = await fetch("/api/profile/photo", {
          method: "POST",
          body: formData,
        });

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok) {
          throw new Error(uploadData.error ?? "Unable to upload profile photo");
        }

        setProfilePhotoUrl(uploadData.profilePhotoUrl);
        setSelectedPhoto(null);
        setPreviewUrl(null);
        setRemoveProfilePhoto(false);
      } else if (removeProfilePhoto) {
        setProfilePhotoUrl(null);
        setRemoveProfilePhoto(false);
      }

      setMessage("Your profile has been saved successfully.");
      setEditing(false);
      window.dispatchEvent(new Event("profile-updated"));
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to save profile."
      );
    } finally {
      setSaving(false);
    }
  }

  const displayedPhoto = previewUrl || profilePhotoUrl;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-[var(--ink)]">
            @{username || "username"}
          </span>
          <span className="rounded-full border border-[var(--ink)]/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[var(--ink)]/70">
            {stats.profileVisibility}
          </span>
        </div>
        <Link
          href="/app/settings"
          className="rounded-full border border-[var(--ink)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--ink)]/80 hover:bg-[var(--ink)]/5"
        >
          Settings
        </Link>
      </div>

      {loading ? (
        <section className="card p-5">
          <p className="text-sm text-[var(--ink)]/60">Loading profile...</p>
        </section>
      ) : (
        <>
          <section className="card space-y-4 p-5">
            <div className="flex items-center gap-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--leaf)]/30 bg-[var(--ink)]/5 text-4xl">
                {displayedPhoto ? (
                  <img
                    src={displayedPhoto}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  avatar
                )}
              </div>

              <div className="grid flex-1 grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-lg font-bold text-[var(--ink)]">{stats.postsCount}</p>
                  <p className="text-xs text-[var(--ink)]/60">Posts</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[var(--ink)]">{stats.followersCount}</p>
                  <p className="text-xs text-[var(--ink)]/60">Followers</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[var(--ink)]">{stats.followingCount}</p>
                  <p className="text-xs text-[var(--ink)]/60">Following</p>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--ink)]">{name || "Your Name"}</p>
              {bio ? (
                <p className="whitespace-pre-wrap text-sm leading-5 text-[var(--ink)]/80">{bio}</p>
              ) : (
                <p className="text-xs text-[var(--ink)]/50">No bio yet.</p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditing((prev) => !prev);
                  setMessage("");
                }}
                className="flex-1 rounded-xl border border-[var(--ink)]/15 bg-[var(--ink)]/5 px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--ink)]/10"
              >
                {editing ? "Close Editor" : "Edit Profile"}
              </button>
              <Link
                href="/app/community"
                className="flex-1 rounded-xl bg-[var(--leaf)] px-4 py-2 text-center text-xs font-semibold text-white hover:opacity-95"
              >
                Open Community
              </Link>
            </div>

            {message && (
              <p role="status" className="text-xs text-[var(--ink)]/70">
                {message}
              </p>
            )}
          </section>

          {editing && (
            <form onSubmit={saveProfile} className="space-y-5">
              <section className="card space-y-4 p-5">
                <div>
                  <h2 className="text-base font-bold text-[var(--ink)]">Profile picture</h2>
                  <p className="text-xs text-[var(--ink)]/60">
                    Upload a photo or pick an emoji.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="profile-photo-upload"
                    className="inline-flex cursor-pointer items-center rounded-xl bg-[var(--leaf)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {displayedPhoto ? "Change photo" : "Upload photo"}
                  </label>

                  <input
                    id="profile-photo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoSelection}
                    className="sr-only"
                  />

                  {displayedPhoto && (
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="rounded-xl border border-[var(--ink)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--ink)]"
                    >
                      Remove photo
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-6 gap-2">
                  {avatars.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => chooseAvatar(item)}
                      aria-label={`Choose avatar ${item}`}
                      aria-pressed={avatar === item && !displayedPhoto}
                      className={`flex aspect-square items-center justify-center rounded-xl border text-2xl ${
                        avatar === item && !displayedPhoto
                          ? "border-[var(--leaf)] bg-[var(--leaf)]/10 ring-2 ring-[var(--leaf)]"
                          : "border-[var(--ink)]/15"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </section>

              <section className="card space-y-4 p-5">
                <div>
                  <label htmlFor="profile-name" className="mb-1.5 block text-xs font-semibold text-[var(--ink)]/80">
                    Display name
                  </label>
                  <input
                    id="profile-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    minLength={2}
                    maxLength={40}
                    required
                    className="pd-input w-full rounded-xl border border-[var(--ink)]/15 bg-transparent px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="profile-username" className="mb-1.5 block text-xs font-semibold text-[var(--ink)]/80">
                    Username
                  </label>
                  <div className="flex items-center rounded-xl border border-[var(--ink)]/15 px-3.5">
                    <span className="text-sm text-[var(--ink)]/55">@</span>
                    <input
                      id="profile-username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value.toLowerCase())}
                      minLength={3}
                      maxLength={20}
                      pattern="[a-zA-Z0-9_]+"
                      required
                      className="pd-input w-full bg-transparent px-2 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-bio" className="mb-1.5 block text-xs font-semibold text-[var(--ink)]/80">
                    Bio
                  </label>
                  <textarea
                    id="profile-bio"
                    value={bio}
                    onChange={(event) => setBio(event.target.value.slice(0, 160))}
                    maxLength={160}
                    rows={3}
                    className="pd-input w-full resize-none rounded-xl border border-[var(--ink)]/15 bg-transparent px-3.5 py-2.5 text-sm"
                  />
                  <p className="mt-1 text-right text-[11px] text-[var(--ink)]/55">
                    {bio.length}/160
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-[var(--leaf)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </section>
            </form>
          )}

          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--ink)]/10 pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]/65">
                Posts
              </h2>
              <span className="text-xs text-[var(--ink)]/55">{myPosts.length}</span>
            </div>

            {myPosts.length === 0 ? (
              <div className="card p-6 text-center">
                <p className="text-sm font-semibold text-[var(--ink)]">No posts yet</p>
                <p className="mt-1 text-xs text-[var(--ink)]/60">
                  Share a photo or story in Community to see it in your grid.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {myPosts.map((post) => {
                  const firstImage = post.images?.[0];
                  return (
                    <Link
                      key={post.id}
                      href="/app/community"
                      className="group relative aspect-square overflow-hidden rounded-lg border border-[var(--ink)]/10 bg-[var(--paper)]"
                    >
                      {firstImage ? (
                        <img
                          src={firstImage.url}
                          alt={post.content || "Post"}
                          loading="lazy"
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-2.5 text-center text-xs leading-4 text-[var(--ink)]/80">
                          <span className="line-clamp-4">{post.content}</span>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {cropOpen && cropImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-editor-title"
        >
          <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 text-gray-900 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="photo-editor-title" className="text-xl font-bold">
                  Edit profile photo
                </h2>
                <p className="text-sm text-gray-500">
                  Drag to reposition, zoom, and rotate your photo.
                </p>
              </div>
              <button
                type="button"
                onClick={cancelPhotoCrop}
                disabled={processingCrop}
                className="rounded-lg px-3 py-2 text-sm hover:bg-gray-100 disabled:opacity-50"
                aria-label="Close photo editor"
              >
                ✕
              </button>
            </div>

            <div className="relative h-72 w-full overflow-hidden rounded-xl bg-gray-950 sm:h-80">
              <Cropper
                image={cropImageUrl}
                crop={crop}
                zoom={zoom}
                rotation={rotation}
                aspect={1}
                cropShape="round"
                showGrid
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onRotationChange={setRotation}
                onCropComplete={(_, areaPixels) =>
                  setCroppedAreaPixels(areaPixels)
                }
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="photo-zoom" className="font-medium">
                  Zoom
                </label>
                <span>{zoom.toFixed(1)}×</span>
              </div>
              <input
                id="photo-zoom"
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
                className="w-full accent-emerald-700"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRotation((value) => (value - 90 + 360) % 360)}
                className="flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium hover:bg-gray-50"
              >
                ↺ Rotate left
              </button>
              <button
                type="button"
                onClick={() => setRotation((value) => (value + 90) % 360)}
                className="flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium hover:bg-gray-50"
              >
                ↻ Rotate right
              </button>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={cancelPhotoCrop}
                disabled={processingCrop}
                className="flex-1 rounded-xl border px-4 py-3 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyPhotoCrop}
                disabled={processingCrop || !croppedAreaPixels}
                className="flex-1 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {processingCrop ? "Processing..." : "Use Photo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}