"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertCircle,
  ImagePlus,
  Loader2,
  LogOut,
  Move,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  X,
  ZoomIn,
} from "lucide-react";
import { authClient } from "@/lib/authClient";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(
  /\/+$/,
  ""
);

type ProfileRole = "customer" | "manager" | "admin";

interface ProfileUser {
  id?: string;
  _id?: string;
  authUserId?: string;
  name: string;
  email: string;
  photoUrl?: string;
  image?: string;
  role?: ProfileRole | string;
  storeName?: string;
  isActive?: boolean;
}

interface ImageFraming {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

interface RoleProfileCardProps {
  expectedRole?: ProfileRole;
  dashboardHref?: string;
  cardTitle?: string;
  dashboardButtonLabel?: string;
}

const DEFAULT_FRAMING: ImageFraming = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
};

function normalizeRole(role?: string): ProfileRole {
  const val = (role || "").toLowerCase().trim();
  if (val === "admin") return "admin";
  if (val === "manager" || val === "store_manager" || val === "vendor") return "manager";
  return "customer";
}

function roleDashboardPath(role: ProfileRole): string {
  if (role === "admin") return "/dashboard/admin";
  if (role === "manager") return "/dashboard/manager";
  return "/dashboard/customer";
}

function buildAvatarFallback(seed: string): string {
  return `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(
    seed || "GreenBasketMember"
  )}`;
}

function extractPhotoUrl(user?: Partial<ProfileUser> | null): string {
  const raw = user?.photoUrl || user?.image || "";
  if (!raw || raw.includes("ui-avatars.com")) return "";
  return raw.trim();
}

function isSafePhotoUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("data:image/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function bakeFramedImageToDataUrl(
  src: string,
  framing: ImageFraming,
  outputSize = 400
): Promise<string | null> {
  if (framing.zoom === 1 && framing.offsetX === 0 && framing.offsetY === 0) {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);

        const ratio = img.naturalWidth / (img.naturalHeight || 1);
        const drawW = ratio > 1 ? outputSize * ratio : outputSize;
        const drawH = ratio > 1 ? outputSize : outputSize / (ratio || 1);
        const tx = (framing.offsetX / 100) * outputSize;
        const ty = (framing.offsetY / 100) * outputSize;

        ctx.clearRect(0, 0, outputSize, outputSize);
        ctx.save();
        ctx.translate(outputSize / 2 + tx, outputSize / 2 + ty);
        ctx.scale(framing.zoom, framing.zoom);
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        resolve(canvas.toDataURL("image/jpeg", 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function ProfileLoadingFallback() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FFFDF5] px-4 text-[#2b2a16]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-[#394d22] bg-[#eef3e2] shadow-[4px_4px_0px_0px_#394d22]">
        <Sparkles className="h-6 w-6 animate-pulse text-[#556B2F]" />
      </div>
      <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#556B2F] uppercase">
        Loading Pantry Member Card…
      </p>
    </main>
  );
}

function RoleProfilePageContent({
  expectedRole = "admin",
  dashboardHref,
  cardTitle,
  dashboardButtonLabel,
}: RoleProfileCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending: sessionPending } = authClient.useSession();

  const [user, setUser] = useState<ProfileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [formData, setFormData] = useState({ name: "", photoUrl: "" });
  const [framing, setFraming] = useState<ImageFraming>(DEFAULT_FRAMING);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error" | "loading";
    text: string;
  } | null>(null);

  const dragRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const signInRedirectHref = useMemo(() => {
    const qs = searchParams?.toString();
    const target = `${pathname || "/profile"}${qs ? `?${qs}` : ""}`;
    return `/sign-in?redirect=${encodeURIComponent(target)}`;
  }, [pathname, searchParams]);

  const syncFormFromUser = useCallback((u: ProfileUser | null) => {
    setFormData({
      name: u?.name || "",
      photoUrl: extractPhotoUrl(u),
    });
    setFraming(DEFAULT_FRAMING);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          credentials: "include",
          cache: "no-store",
        });

        if (res.status === 401 || res.status === 403) {
          if (active) router.replace(signInRedirectHref);
          return;
        }

        if (!res.ok) {
          if (active) {
            setStatusBanner({
              type: "error",
              text: `Could not verify session (HTTP ${res.status}).`,
            });
          }
          return;
        }

        const data = await res.json().catch(() => null);
        if (!active) return;

        const currentUser: ProfileUser | null = data?.user || null;
        if (!currentUser) {
          router.replace(signInRedirectHref);
          return;
        }

        if (currentUser.isActive === false) {
          setStatusBanner({
            type: "error",
            text: "This account is deactivated. Contact an administrator.",
          });
          setUser(currentUser);
          return;
        }

        const resolvedRole = normalizeRole(currentUser.role);
        if (expectedRole && resolvedRole !== expectedRole) {
          router.replace(roleDashboardPath(resolvedRole));
          return;
        }

        setUser({ ...currentUser, role: resolvedRole });
        syncFormFromUser(currentUser);
      } catch {
        if (active) setStatusBanner({ type: "error", text: "Could not load session." });
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [expectedRole, router, signInRedirectHref, syncFormFromUser]);

  const savedPhoto = extractPhotoUrl(user);
  const previewPhoto =
    (isEditing ? formData.photoUrl.trim() : savedPhoto) ||
    buildAvatarFallback(formData.name || user?.name || expectedRole);

  const isFramingAdjusted =
    framing.zoom !== 1 || framing.offsetX !== 0 || framing.offsetY !== 0;

  const isFormChanged = useMemo(() => {
    if (!user) return false;
    return (
      formData.name.trim() !== (user.name || "").trim() ||
      formData.photoUrl.trim() !== savedPhoto ||
      isFramingAdjusted
    );
  }, [formData.name, formData.photoUrl, isFramingAdjusted, savedPhoto, user]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: framing.offsetX,
      origY: framing.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startX) / (rect.width || 1)) * 100;
    const dy = ((e.clientY - dragRef.current.startY) / (rect.height || 1)) * 100;
    setFraming((prev) => ({
      ...prev,
      offsetX: Math.max(-45, Math.min(45, Math.round(dragRef.current.origX + dx))),
      offsetY: Math.max(-45, Math.min(45, Math.round(dragRef.current.origY + dy))),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isFormChanged || updating || user.isActive === false) return;

    const trimmedName = formData.name.trim();
    const trimmedPhoto = formData.photoUrl.trim();

    if (!trimmedName) {
      setStatusBanner({ type: "error", text: "Please enter your name." });
      return;
    }

    if (!isSafePhotoUrl(trimmedPhoto)) {
      setStatusBanner({
        type: "error",
        text: "Photo URL must start with http://, https://, or a valid image.",
      });
      return;
    }

    setUpdating(true);
    setStatusBanner({ type: "loading", text: "Saving GreenBasket profile..." });

    try {
      let nextPhoto = trimmedPhoto;
      if (nextPhoto && isFramingAdjusted) {
        const baked = await bakeFramedImageToDataUrl(nextPhoto, framing);
        if (baked) nextPhoto = baked;
      }

      const res = await fetch(`${API_BASE_URL}/api/auth/update-profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: trimmedName,
          photoUrl: nextPhoto,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Could not update profile.");
      }

      const updatedUser: ProfileUser = {
        ...user,
        ...data.user,
        role: normalizeRole(data.user?.role || user.role),
      };
      setUser(updatedUser);
      syncFormFromUser(updatedUser);
      setIsEditing(false);
      setStatusBanner({ type: "success", text: "Profile updated in GreenBasket." });
      window.dispatchEvent(new Event("greenbasket-auth-changed"));
      toast.success("Profile saved");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save profile.";
      setStatusBanner({ type: "error", text: msg });
      toast.error(msg);
    } finally {
      setUpdating(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      await authClient.signOut();
    } catch {
      // Still clear local UI state and route to /sign-in
    } finally {
      setUser(null);
      window.dispatchEvent(new Event("greenbasket-auth-changed"));
      router.replace("/sign-in");
      router.refresh();
    }
  };

  const activeRole = normalizeRole(user?.role || expectedRole);
  const resolvedDashboardHref = dashboardHref || roleDashboardPath(activeRole);
  const resolvedTitle =
    cardTitle ||
    (activeRole === "admin"
      ? "Admin Profile"
      : activeRole === "manager"
        ? "Manager Profile"
        : "Customer Profile");
  const resolvedDashboardLabel =
    dashboardButtonLabel ||
    (activeRole === "admin"
      ? "Admin Dashboard"
      : activeRole === "manager"
        ? "Manager Dashboard"
        : "My Orders & Dashboard");

  if (loading || (sessionPending && !user)) {
    return <ProfileLoadingFallback />;
  }

  return (
    <main className="relative min-h-screen overflow-x-clip bg-[#FFFDF5] px-4 pt-36 pb-24 text-[#2b2a16] sm:px-6 sm:pt-40">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <div
          style={{
            backgroundImage:
              "radial-gradient(rgba(57, 77, 34, 0.14) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
          className="absolute inset-0"
        />
        <div
          style={{
            background:
              "radial-gradient(circle, rgba(85, 107, 47, 0.14) 0%, transparent 72%)",
          }}
          className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full blur-3xl"
        />
        <div
          style={{
            background:
              "radial-gradient(circle, rgba(222, 91, 45, 0.12) 0%, transparent 72%)",
          }}
          className="absolute right-[-100px] bottom-10 h-[420px] w-[420px] rounded-full blur-3xl"
        />
      </div>

      <AnimatePresence>
        {statusBanner && (
          <motion.div
            initial={{ opacity: 0, y: -16, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -12, x: "-50%" }}
            className="fixed top-24 left-1/2 z-50 flex w-[92vw] max-w-md items-center gap-2.5 rounded-2xl border-[2.5px] border-[#394d22] bg-[#FFFDF5] px-4 py-3 shadow-[4px_4px_0px_0px_#394d22]"
          >
            {statusBanner.type === "loading" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#556B2F]" />
            ) : statusBanner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#556B2F]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#de5b2d]" />
            )}
            <p className="font-mono text-xs font-bold text-[#2b2a16]">
              {statusBanner.text}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#394d22] pb-4">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#de5b2d] uppercase">
              GreenBasket Member Card
            </p>
            <h1 className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl">
              {resolvedTitle}
            </h1>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#556B2F] underline hover:text-[#de5b2d]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Back to Shop
          </Link>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <section className="rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#eef3e2] p-6 shadow-[6px_6px_0px_0px_#394d22] lg:col-span-5">
            <div className="flex flex-col items-center space-y-3.5 text-center">
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-[1.6rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5]">
                <img
                  src={previewPhoto}
                  alt={user?.name || activeRole}
                  style={
                    isEditing
                      ? {
                          transform: `translate(${framing.offsetX}%, ${framing.offsetY}%) scale(${framing.zoom})`,
                        }
                      : undefined
                  }
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = buildAvatarFallback(user?.name || activeRole);
                  }}
                />
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-3 py-0.5 font-mono text-[10px] font-black tracking-widest text-[#556B2F] uppercase">
                <Sprout className="h-3 w-3 text-[#de5b2d]" />
                {activeRole.toUpperCase()}
              </span>

              <div className="space-y-1">
                <h2 className="text-2xl font-black text-[#2b2a16]">
                  {user?.name || "Member"}
                </h2>
                <p className="font-mono text-xs break-all text-[#394d22]/75 select-all">
                  {user?.email || "—"}
                </p>
              </div>

              <div className="flex w-full flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={user?.isActive === false}
                  onClick={() => {
                    if (isEditing) {
                      syncFormFromUser(user);
                      setIsEditing(false);
                    } else {
                      setIsEditing(true);
                    }
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] px-4 py-3 font-mono text-xs font-black tracking-wider text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {isEditing ? "Exit Edit Mode" : "Edit Profile"}
                </button>

                <button
                  type="button"
                  onClick={() => router.push(resolvedDashboardHref)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#394d22] bg-[#556B2F] px-4 py-3 font-mono text-xs font-black tracking-wider text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                >
                  {resolvedDashboardLabel}
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#de5b2d]/50 bg-[#FFFDF5] px-4 py-3 font-mono text-xs font-black tracking-wider text-[#de5b2d] uppercase transition hover:bg-[#de5b2d] hover:text-[#FFFDF5] disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {signingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </div>
            </div>
          </section>

          <section className="lg:col-span-7">
            <AnimatePresence mode="wait">
              {isEditing ? (
                <motion.form
                  key="edit"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  onSubmit={handleSaveProfile}
                  className="space-y-4 rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-6 shadow-[6px_6px_0px_0px_#394d22]"
                >
                  <div className="flex items-center justify-between border-b-2 border-dashed border-[#394d22]/25 pb-3">
                    <span className="font-mono text-xs font-black tracking-wider text-[#556B2F] uppercase">
                      Edit Account Details
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        syncFormFromUser(user);
                        setIsEditing(false);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/30 bg-[#eef3e2] px-3 py-1 font-mono text-[10px] font-bold text-[#394d22] uppercase"
                    >
                      <ArrowLeft className="h-3 w-3 text-[#de5b2d]" />
                      Cancel
                    </button>
                  </div>

                  <div className="space-y-3 rounded-2xl border-2 border-dashed border-[#394d22]/30 bg-[#eef3e2]/70 p-4">
                    <div className="flex flex-col items-center gap-3.5 sm:flex-row sm:items-start">
                      <div
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        className="relative h-20 w-20 shrink-0 cursor-grab touch-none overflow-hidden rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] active:cursor-grabbing"
                      >
                        <img
                          src={previewPhoto}
                          alt="Avatar preview"
                          draggable={false}
                          style={{
                            transform: `translate(${framing.offsetX}%, ${framing.offsetY}%) scale(${framing.zoom})`,
                          }}
                          className="h-full w-full object-cover select-none"
                        />
                      </div>

                      <div className="w-full min-w-0 flex-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="inline-flex items-center gap-1 font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
                            <ImagePlus className="h-3.5 w-3.5 text-[#556B2F]" />
                            Photo URL
                          </label>
                          {formData.photoUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setFormData((p) => ({ ...p, photoUrl: "" }));
                                setFraming(DEFAULT_FRAMING);
                              }}
                              className="inline-flex cursor-pointer items-center gap-0.5 font-mono text-[10px] font-bold text-[#de5b2d]"
                            >
                              <X className="h-3 w-3" />
                              Clear
                            </button>
                          )}
                        </div>
                        <input
                          type="url"
                          value={formData.photoUrl}
                          onChange={(e) =>
                            setFormData((p) => ({ ...p, photoUrl: e.target.value }))
                          }
                          placeholder="https://example.com/photo.jpg"
                          className="w-full rounded-xl border-2 border-[#394d22]/30 bg-[#FFFDF5] px-3 py-2 text-xs font-semibold text-[#2b2a16] focus:border-[#556B2F] focus:outline-none"
                        />
                        {isFramingAdjusted && (
                          <button
                            type="button"
                            onClick={() => setFraming(DEFAULT_FRAMING)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#394d22]/30 bg-[#FFFDF5] px-2.5 py-1 font-mono text-[10px] font-bold text-[#394d22] uppercase"
                          >
                            <RotateCcw className="h-3 w-3 text-[#de5b2d]" />
                            Reset Framing
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 border-t border-[#394d22]/15 pt-3 sm:grid-cols-3">
                      <label className="font-mono text-[10px] font-bold text-[#394d22]">
                        <span className="flex justify-between">
                          <span className="inline-flex items-center gap-1">
                            <ZoomIn className="h-3 w-3" /> Zoom
                          </span>
                          {framing.zoom.toFixed(2)}x
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.05}
                          value={framing.zoom}
                          onChange={(e) =>
                            setFraming((p) => ({ ...p, zoom: Number(e.target.value) }))
                          }
                          className="mt-1 w-full accent-[#556B2F]"
                        />
                      </label>
                      <label className="font-mono text-[10px] font-bold text-[#394d22]">
                        <span className="flex justify-between">
                          <span className="inline-flex items-center gap-1">
                            <Move className="h-3 w-3" /> Pan X
                          </span>
                          {framing.offsetX}%
                        </span>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          value={framing.offsetX}
                          onChange={(e) =>
                            setFraming((p) => ({ ...p, offsetX: Number(e.target.value) }))
                          }
                          className="mt-1 w-full accent-[#556B2F]"
                        />
                      </label>
                      <label className="font-mono text-[10px] font-bold text-[#394d22]">
                        <span className="flex justify-between">
                          <span className="inline-flex items-center gap-1">
                            <Move className="h-3 w-3" /> Pan Y
                          </span>
                          {framing.offsetY}%
                        </span>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          value={framing.offsetY}
                          onChange={(e) =>
                            setFraming((p) => ({ ...p, offsetY: Number(e.target.value) }))
                          }
                          className="mt-1 w-full accent-[#556B2F]"
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, name: e.target.value }))
                      }
                      className="w-full rounded-xl border-2 border-[#394d22]/30 bg-[#eef3e2]/50 px-4 py-2.5 text-sm font-semibold text-[#2b2a16] focus:border-[#556B2F] focus:bg-[#FFFDF5] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={user?.email || ""}
                      disabled
                      className="w-full cursor-not-allowed rounded-xl border-2 border-[#394d22]/15 bg-[#eef3e2] px-4 py-2.5 text-sm text-[#394d22]/65"
                    />
                  </div>

                  {isFormChanged && (
                    <button
                      type="submit"
                      disabled={updating}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#394d22] bg-[#556B2F] py-3 font-mono text-xs font-black tracking-wider text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-60"
                    >
                      {updating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      {updating ? "Saving Changes..." : "Save Changes"}
                    </button>
                  )}
                </motion.form>
              ) : (
                <motion.div
                  key="summary"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-5 rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-6 shadow-[6px_6px_0px_0px_#394d22]"
                >
                  <div className="flex items-center justify-between border-b-2 border-dashed border-[#394d22]/25 pb-3">
                    <span className="font-mono text-xs font-black tracking-wider text-[#556B2F] uppercase">
                      Account Summary
                    </span>
                    <span className="rounded-full border border-[#394d22]/25 bg-[#eef3e2] px-3 py-0.5 font-mono text-[10px] font-bold text-[#394d22] uppercase">
                      {user?.isActive === false ? "Inactive" : "Active"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 rounded-2xl border-2 border-[#394d22]/20 bg-[#eef3e2]/65 p-5 sm:grid-cols-2">
                    <div>
                      <span className="block font-mono text-[10px] font-bold tracking-widest text-[#394d22]/65 uppercase">
                        Full Name
                      </span>
                      <span className="mt-1 block text-sm font-black text-[#2b2a16]">
                        {user?.name || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] font-bold tracking-widest text-[#394d22]/65 uppercase">
                        Role
                      </span>
                      <span className="mt-1 block font-mono text-sm font-black text-[#556B2F] uppercase">
                        {activeRole}
                      </span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block font-mono text-[10px] font-bold tracking-widest text-[#394d22]/65 uppercase">
                        Email Address
                      </span>
                      <span className="mt-1 block font-mono text-sm font-bold break-all text-[#2b2a16] select-all">
                        {user?.email || "—"}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function RoleProfilePage(props: RoleProfileCardProps) {
  return (
    <Suspense fallback={<ProfileLoadingFallback />}>
      <RoleProfilePageContent {...props} />
    </Suspense>
  );
}