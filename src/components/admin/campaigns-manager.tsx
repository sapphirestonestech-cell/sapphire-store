"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CampaignSummary } from "@/lib/campaigns";
import {
  getCloudinarySignature,
  uploadFileToCloudinary,
} from "@/lib/cloudinary-client";

const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

interface ImageValue {
  url: string;
  publicId?: string;
}

function ImageField({
  id,
  label,
  help,
  recommended,
  value,
  aspect,
  busy,
  onChange,
  onError,
}: {
  id: string;
  label: string;
  help: string;
  recommended: string;
  value: ImageValue | null;
  aspect: string;
  busy: boolean;
  onChange: (value: ImageValue | null) => void;
  onError: (message: string | null) => void;
}) {
  const [uploading, setUploading] = useState(false);

  async function pick(file: File) {
    onError(null);
    if (!ACCEPTED.includes(file.type)) {
      onError("Use a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      onError("That image is over 8 MB. Choose a smaller file.");
      return;
    }
    setUploading(true);
    try {
      const sig = await getCloudinarySignature("campaigns");
      const uploaded = await uploadFileToCloudinary(file, sig);
      onChange(uploaded);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "The upload failed. Try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div>
        <p className="text-body font-medium">{label}</p>
        <p className="text-caption text-muted">{help}</p>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div
          className={`relative w-40 overflow-hidden rounded-sm border border-border-subtle bg-app ${aspect}`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN preview
            <img
              src={value.url}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center px-3 text-center text-caption text-muted">
              No image yet
            </div>
          )}
          {uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-card/80 text-caption">
              Uploading…
            </div>
          ) : null}
        </div>
        <div className="space-y-2">
          <p className="max-w-xs text-caption text-muted">{recommended}</p>
          <div className="flex flex-wrap gap-2">
            <label
              className={`inline-flex min-h-10 cursor-pointer items-center rounded-pill border border-border-subtle bg-card px-4 text-label font-medium ${
                busy || uploading ? "opacity-60" : ""
              }`}
            >
              {value ? "Replace image" : "Upload image"}
              <input
                id={id}
                type="file"
                accept={ACCEPTED.join(",")}
                className="sr-only"
                disabled={busy || uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void pick(file);
                  e.target.value = "";
                }}
              />
            </label>
            {value ? (
              <button
                type="button"
                disabled={busy || uploading}
                onClick={() => onChange(null)}
                className="inline-flex min-h-10 items-center rounded-pill px-4 text-label font-medium text-danger disabled:text-muted"
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function reorder(rows: CampaignSummary[], id: string, delta: number) {
  const sorted = [...rows].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const from = sorted.findIndex((row) => row.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= sorted.length) return sorted;
  const [moved] = sorted.splice(from, 1);
  sorted.splice(to, 0, moved);
  return sorted;
}

/**
 * Admin promotion manager — ProductReq.md §5.1 (hero) and §6.5 (admin
 * settings). One active banner is a still hero; two or more make the
 * homepage carousel.
 */
export function CampaignsManager({
  initial,
}: {
  initial: CampaignSummary[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [altText, setAltText] = useState("");
  const [linkHref, setLinkHref] = useState("");
  const [desktopImage, setDesktopImage] = useState<ImageValue | null>(null);
  const [mobileImage, setMobileImage] = useState<ImageValue | null>(null);
  const [isActive, setIsActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const activeCount = rows.filter((row) => row.isActive).length;

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setAltText("");
    setLinkHref("");
    setDesktopImage(null);
    setMobileImage(null);
    setIsActive(true);
    setError(null);
  }

  function startEdit(row: CampaignSummary) {
    setEditingId(row.id);
    setTitle(row.title);
    setAltText(row.altText);
    setLinkHref(row.linkHref ?? "");
    setDesktopImage(row.desktopImage);
    setMobileImage(row.mobileImage ?? null);
    setIsActive(row.isActive);
    setError(null);
    setSaved(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function refreshRows() {
    try {
      const res = await fetch("/api/admin/campaigns");
      const data = (await res.json()) as { campaigns?: CampaignSummary[] };
      if (data.campaigns) setRows(data.campaigns);
    } catch {
      /* The next page load will refresh the list. */
    }
  }

  async function call(
    url: string,
    method: string,
    body?: unknown,
  ): Promise<boolean> {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch(url, {
        method,
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Something went wrong. Try again.");
        return false;
      }
      return true;
    } catch {
      setError("Check your connection and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(null);
    if (!desktopImage) {
      setError("Upload the desktop image first.");
      return;
    }
    if (!altText.trim()) {
      setError("Add a short description of the image for screen readers.");
      return;
    }

    const payload = {
      title,
      altText,
      desktopImage,
      mobileImage: mobileImage ?? null,
      linkHref: linkHref.trim(),
      isActive,
    };
    const ok = editingId
      ? await call(`/api/admin/campaigns/${editingId}`, "PATCH", payload)
      : await call("/api/admin/campaigns", "POST", payload);
    if (!ok) return;

    const message = editingId
      ? "Promotion updated."
      : "Promotion added. It is live on the homepage.";
    await refreshRows();
    resetForm();
    setSaved(message);
    router.refresh();
  }

  async function toggleActive(row: CampaignSummary) {
    const ok = await call(`/api/admin/campaigns/${row.id}`, "PATCH", {
      isActive: !row.isActive,
    });
    if (!ok) return;
    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, isActive: !item.isActive } : item,
      ),
    );
    router.refresh();
  }

  async function remove(row: CampaignSummary) {
    if (
      !window.confirm(
        `Delete “${row.title}”? It will be removed from the homepage.`,
      )
    ) {
      return;
    }
    const ok = await call(`/api/admin/campaigns/${row.id}`, "DELETE");
    if (!ok) return;
    if (editingId === row.id) resetForm();
    setRows((prev) => prev.filter((item) => item.id !== row.id));
    router.refresh();
  }

  async function move(row: CampaignSummary, delta: number) {
    const next = reorder(rows, row.id, delta);
    if (next === rows) return;
    setBusy(true);
    setError(null);
    try {
      await Promise.all(
        next.map((item, index) =>
          item.displayOrder === index + 1
            ? Promise.resolve()
            : fetch(`/api/admin/campaigns/${item.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ displayOrder: index + 1 }),
              }),
        ),
      );
      await refreshRows();
      router.refresh();
    } catch {
      setError("The order could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const sortedRows = [...rows].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="rounded-md bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-sans text-subheading">
              {editingId ? "Edit promotion" : "Add a promotion"}
            </h2>
            <p className="mt-1 max-w-2xl text-body text-muted">
              Upload the sales artwork customers should see at the top of the
              homepage. One active promotion shows as a still hero; two or
              more play as a carousel.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex min-h-10 items-center rounded-pill border border-border-subtle bg-card px-4 text-label font-medium"
            >
              Cancel edit
            </button>
          ) : null}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-body font-medium">Name</span>
            <input
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. End of the Year Sale"
              className="h-12 w-full rounded-pill border border-border-subtle bg-card px-5 text-body-lg"
            />
            <span className="block text-caption text-muted">
              Only you see this name; it labels the promotion in this list.
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-body font-medium">Button link (optional)</span>
            <input
              value={linkHref}
              onChange={(e) => setLinkHref(e.target.value)}
              placeholder="/shop"
              className="h-12 w-full rounded-pill border border-border-subtle bg-card px-5 text-body-lg"
            />
            <span className="block text-caption text-muted">
              Makes the whole banner clickable. Use a page path like{" "}
              <code>/shop</code> or a full <code>https://</code> link.
            </span>
          </label>
        </div>

        <label className="mt-4 block space-y-1.5">
          <span className="text-body font-medium">Image description</span>
          <textarea
            required
            maxLength={250}
            rows={2}
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="e.g. End of the year sale — 10% off rings, 16–23 December 2026."
            className="w-full rounded-md border border-border-subtle bg-card px-4 py-3 text-body-lg"
          />
          <span className="block text-caption text-muted">
            Read aloud by screen readers. Describe the offer and dates shown
            in the artwork.
          </span>
        </label>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ImageField
            id="desktop-image"
            label="Desktop image"
            help="Required. This is the wide banner shown on computers."
            recommended="Best at 1920 × 640 px (3:1) or larger, JPG/PNG/WebP."
            value={desktopImage}
            aspect="aspect-[3/1]"
            busy={busy}
            onChange={setDesktopImage}
            onError={setError}
          />
          <ImageField
            id="mobile-image"
            label="Mobile image (optional)"
            help="A separate crop for phones. Leave empty to use a 4:3 crop of the desktop image."
            recommended="Best at 1200 × 900 px (4:3)."
            value={mobileImage}
            aspect="aspect-[4/3]"
            busy={busy}
            onChange={setMobileImage}
            onError={setError}
          />
        </div>

        <label className="mt-5 flex items-center gap-3">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="size-4 rounded-sm border-border-default"
          />
          <span className="text-body font-medium">
            Show on the homepage
          </span>
        </label>

        {error ? (
          <p role="alert" className="mt-4 text-body text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 items-center rounded-pill bg-accent px-6 text-body-lg font-medium text-primary disabled:bg-border-default disabled:text-muted"
          >
            {busy
              ? "Saving…"
              : editingId
                ? "Save changes"
                : "Add promotion"}
          </button>
          <span aria-live="polite" className="text-body text-success">
            {saved ?? ""}
          </span>
        </div>
      </form>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-sans text-subheading">Homepage promotions</h2>
          <p className="mt-1 text-body text-muted">
            {rows.length === 0
              ? "No promotions yet."
              : `${rows.length} total · ${activeCount} live`}
            {activeCount > 1
              ? " — the homepage is showing a carousel."
              : activeCount === 1
                ? " — the homepage is showing one still banner."
                : rows.length > 0
                  ? " — the homepage is showing the default brand hero."
                  : ""}
          </p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center rounded-pill border border-border-subtle bg-card px-4 text-label font-medium"
        >
          View homepage
        </a>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-md bg-card p-10 text-center shadow-card">
          <p className="text-subheading">No promotions yet</p>
          <p className="mx-auto mt-2 max-w-md text-body text-muted">
            Upload a sale banner above. Add a second one and the homepage
            switches from a still hero to a carousel automatically.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {sortedRows.map((row, index) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-4 rounded-md bg-card p-4 shadow-card"
            >
              <div className="flex items-center gap-3">
                <div className="relative h-16 w-48 shrink-0 overflow-hidden rounded-sm border border-border-subtle bg-app">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN thumbnail */}
                  <img
                    src={row.desktopImage.url}
                    alt=""
                    className="size-full object-cover"
                  />
                </div>
                {row.mobileImage ? (
                  <div className="relative h-16 w-[5.3rem] shrink-0 overflow-hidden rounded-sm border border-border-subtle bg-app">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary CDN thumbnail */}
                    <img
                      src={row.mobileImage.url}
                      alt=""
                      className="size-full object-cover"
                    />
                  </div>
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-body-lg font-medium">{row.title}</p>
                <p className="mt-0.5 line-clamp-1 text-caption text-muted">
                  {row.altText}
                </p>
                <p className="mt-1 text-label text-muted">
                  {row.linkHref ? `Links to ${row.linkHref}` : "No link"} ·{" "}
                  {row.mobileImage ? "Desktop + mobile images" : "Desktop image"}
                </p>
                <span
                  className={`mt-2 inline-flex rounded-pill px-2.5 py-1 text-label font-medium ${
                    row.isActive
                      ? "bg-accent-wash text-accent-strong"
                      : "bg-app text-muted"
                  }`}
                >
                  {row.isActive ? "Live" : "Hidden"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => move(row, -1)}
                  disabled={busy || index === 0}
                  aria-label={`Move ${row.title} up`}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-pill border border-border-subtle bg-card px-3 text-label font-medium disabled:text-muted"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(row, 1)}
                  disabled={busy || index === sortedRows.length - 1}
                  aria-label={`Move ${row.title} down`}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-pill border border-border-subtle bg-card px-3 text-label font-medium disabled:text-muted"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(row)}
                  disabled={busy}
                  className="inline-flex min-h-10 items-center rounded-pill border border-border-subtle bg-card px-4 text-label font-medium disabled:bg-border-default"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(row)}
                  disabled={busy}
                  className="inline-flex min-h-10 items-center rounded-pill border border-border-subtle bg-card px-4 text-label font-medium disabled:bg-border-default"
                >
                  {row.isActive ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={() => remove(row)}
                  disabled={busy}
                  className="inline-flex min-h-10 items-center rounded-pill px-4 text-label font-medium text-danger disabled:text-muted"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
