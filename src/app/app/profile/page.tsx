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
      (blob) => blob ? resolve(blob) : reject(new Error("Unable to process photo.")),
      "image/jpeg",
      0.92
    );
  });
}

export default function ProfilePage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState(avatars[0]);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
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

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load profile");

        const data = await response.json();
        if (!active) return;

        setName(data.profile.name ?? "");
        setUsername(data.profile.username ?? "");
        setBio(data.profile.bio ?? "");
        setAvatar(data.profile.avatar ?? avatars[0]);
        setProfilePhotoUrl(data.profile.profilePhotoUrl ?? null);
      } catch {
        if (active) {
          setMessage("Unable to load your profile. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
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
                Choose an emoji or upload your own photo.
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-gray-100 text-4xl">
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

              <div className="min-w-0">
                <p className="font-semibold">{name || "Your name"}</p>
                <p className="text-sm text-gray-500">
                  @{username || "username"}
                </p>
                {selectedPhoto && (
                  <p className="mt-1 text-xs text-emerald-700">
                    New photo preview — save to apply
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="profile-photo-upload"
                className="inline-flex cursor-pointer items-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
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
                  className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
                >
                  Remove photo
                </button>
              )}
            </div>

            <p className="text-xs text-gray-500">
              JPG, PNG, or WebP. Maximum file size: 4 MB.
            </p>

            <div>
              <h3 className="mb-3 text-sm font-semibold">Or choose an emoji</h3>
              <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
                {avatars.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => chooseAvatar(item)}
                    aria-label={`Choose avatar ${item}`}
                    aria-pressed={avatar === item && !displayedPhoto}
                    className={`flex aspect-square items-center justify-center rounded-2xl border text-3xl ${
                      avatar === item && !displayedPhoto
                        ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-600"
                        : "border-gray-200"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="card space-y-4 p-5">
            <div>
              <h2 className="text-xl font-semibold">Personal information</h2>
              <p className="mt-1 text-sm text-gray-500">
                Your display name and unique username.
              </p>
            </div>

            <div>
              <label
                htmlFor="profile-name"
                className="mb-2 block text-sm font-medium"
              >
                Display name
              </label>
              <input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={40}
                required
                className="pd-input w-full rounded-xl border border-gray-300 bg-transparent px-4 py-3 text-base"
                placeholder="Your display name"
              />
            </div>

            <div>
              <label
                htmlFor="profile-bio"
                className="mb-2 block text-sm font-medium"
              >
                Bio
              </label>
              <textarea
                id="profile-bio"
                value={bio}
                onChange={(event) => setBio(event.target.value.slice(0, 160))}
                maxLength={160}
                rows={3}
                className="pd-input w-full resize-none rounded-xl border border-gray-300 bg-transparent px-4 py-3 text-base"
                placeholder="Tell people a little about yourself..."
              />
              <p className="mt-1 text-right text-xs text-gray-500">
                {bio.length}/160
              </p>
            </div>

            <div>
              <label
                htmlFor="profile-username"
                className="mb-2 block text-sm font-medium"
              >
                Username
              </label>
              <div className="flex items-center rounded-xl border border-gray-300 px-4">
                <span className="text-gray-500">@</span>
                <input
                  id="profile-username"
                  value={username}
                  onChange={(event) =>
                    setUsername(event.target.value.toLowerCase())
                  }
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  required
                  className="pd-input w-full bg-transparent px-2 py-3 text-base outline-none"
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
                ↶ Rotate left
              </button>
              <button
                type="button"
                onClick={() => setRotation((value) => (value + 90) % 360)}
                className="flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium hover:bg-gray-50"
              >
                ↷ Rotate right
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
