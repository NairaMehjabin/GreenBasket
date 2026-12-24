"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  Sparkles,
  ShoppingBasket,
  Mail,
  Lock,
  User,
  Store,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
  Link2,
  RotateCcw,
  Crop,
} from "lucide-react";
import { authClient } from "../../lib/authClient";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(
  /\/+$/,
  ""
);
const IMGBB_API_KEY = process.env.NEXT_PUBLIC_IMGBB_API_KEY || "";

export type AuthMode = "sign-in" | "sign-up";
type AccountRole = "customer" | "manager";

function GoogleLogoMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="h-4 w-4 shrink-0">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.54-1.14 2.85-2.4 3.72v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.21z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.93.46 3.75 1.29 5.38l3.99-3.14z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
    </svg>
  );
}

function validatePassword(pw: string): string | null {
  if (pw.length < 6) return "Password must be at least 6 characters long.";
  if (!/[A-Z]/.test(pw)) return "Add at least one uppercase letter.";
  if (!/[a-z]/.test(pw)) return "Add at least one lowercase letter.";
  return null;
}

function getRoleRedirect(role?: string, fallback?: string | null): string {
  if (fallback && fallback.startsWith("/") && !fallback.startsWith("//")) return fallback;
  switch ((role || "").toLowerCase()) {
    case "admin":
      return "/dashboard/admin";
    case "manager":
    case "store_manager":
    case "vendor":
      return "/dashboard/manager";
    default:
      return "/dashboard/customer";
  }
}

interface AuthFormViewProps {
  initialMode?: AuthMode;
}

export default function AuthFormView({
  initialMode = "sign-in",
}: AuthFormViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<AccountRole>("customer");

  const [name, setName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [imageInputMode, setImageInputMode] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [urlDraft, setUrlDraft] = useState("");
  const [previewError, setPreviewError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [applyingCrop, setApplyingCrop] = useState(false);
  const previewImgRef = useRef<HTMLImageElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const reportError = (msg: string) => {
    setFeedback({ type: "error", text: msg });
    toast.error(msg);
  };

  const reportSuccess = (msg: string) => {
    setFeedback({ type: "success", text: msg });
    toast.success(msg);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setFeedback(null);
  };

  const resetAdjustment = () => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const updatePreviewUrl = (nextUrl: string) => {
    setImageUrl(nextUrl);
    setPreviewError(false);
    resetAdjustment();
  };

  const uploadBlobToImgBB = async (
    fileOrBlob: Blob,
    filename = "profile.png"
  ): Promise<string> => {
    if (!IMGBB_API_KEY) throw new Error("ImgBB API key is not configured.");
    const formData = new FormData();
    formData.append("image", fileOrBlob, filename);
    const res = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`,
      {
        method: "POST",
        body: formData,
      }
    );
    const data = await res.json();
    if (!res.ok || !data?.success || !data?.data?.url) {
      throw new Error(data?.error?.message || "Failed to upload image.");
    }
    return String(data.data.url);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    if (!IMGBB_API_KEY) {
      return reportError("ImgBB key missing. Paste an image URL instead.");
    }
    try {
      setUploadingImage(true);
      const uploaded = await uploadBlobToImgBB(file, file.name);
      setUrlDraft(uploaded);
      updatePreviewUrl(uploaded);
      reportSuccess("Photo popped into preview!");
    } catch (err) {
      reportError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleApplyUrl = () => {
    setFeedback(null);
    const trimmed = urlDraft.trim();
    if (!trimmed) return updatePreviewUrl("");
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error();
      }
      updatePreviewUrl(trimmed);
    } catch {
      reportError("Enter a valid http:// or https:// image URL.");
    }
  };

  const handleSaveAdjustedCrop = async () => {
    if (!imageUrl || !previewImgRef.current || previewError) return;
    try {
      setApplyingCrop(true);
      const imgEl = previewImgRef.current;
      const canvas = document.createElement("canvas");
      const size = 400;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.fillStyle = "#FFFDF5";
      ctx.fillRect(0, 0, size, size);
      const natW = imgEl.naturalWidth || size;
      const natH = imgEl.naturalHeight || size;
      const scale = Math.max(size / natW, size / natH) * zoom;
      const drawW = natW * scale;
      const drawH = natH * scale;
      ctx.drawImage(
        imgEl,
        (size - drawW) / 2 + (offsetX / 100) * size,
        (size - drawH) / 2 + (offsetY / 100) * size,
        drawW,
        drawH
      );
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png", 0.92)
      );
      if (!blob) throw new Error("Could not render image.");
      if (IMGBB_API_KEY) {
        const cropped = await uploadBlobToImgBB(blob, "greenbasket-pfp.png");
        setUrlDraft(cropped);
        updatePreviewUrl(cropped);
        reportSuccess("Crop saved!");
      } else {
        const reader = new FileReader();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Read failed."));
          reader.readAsDataURL(blob);
        });
        updatePreviewUrl(dataUrl);
      }
    } catch (err) {
      reportError(err instanceof Error ? err.message : "Crop failed.");
    } finally {
      setApplyingCrop(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      return reportError("Please enter both email and password.");
    }

    if (mode === "sign-up") {
      if (!name.trim()) return reportError("Please enter your full name.");
      if (role === "manager" && !storeName.trim()) {
        return reportError("Please enter your grocery store name.");
      }
      const pwError = validatePassword(password);
      if (pwError) return reportError(pwError);
    }

    try {
      setSubmitting(true);
      const photoUrl =
        imageUrl.trim() || (imageInputMode === "url" ? urlDraft.trim() : "");
      const endpoint =
        mode === "sign-in" ? "/api/auth/login" : "/api/auth/register";
      const body =
        mode === "sign-in"
          ? { email: trimmedEmail, password }
          : {
              name: name.trim(),
              email: trimmedEmail,
              password,
              role,
              ...(role === "manager" ? { storeName: storeName.trim() } : {}),
              ...(photoUrl ? { photoUrl } : {}),
            };

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || "Authentication failed.");
      }

      window.dispatchEvent(new Event("greenbasket-auth-changed"));

      if (mode === "sign-up") {
        reportSuccess("Account created! Switch to Sign In to hop in.");
        switchMode("sign-in");
        return;
      }

      const resolvedRole = String(data?.user?.role || "customer");
      const targetRedirect = getRoleRedirect(resolvedRole, redirectParam);
      reportSuccess(`Welcome back (${resolvedRole})!`);
      router.replace(targetRedirect);
    } catch (err) {
      reportError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setFeedback(null);
    setGoogleLoading(true);
    try {
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "http://localhost:3000";
      const callbackURL = `${origin}${getRoleRedirect(role, redirectParam)}`;
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL,
      });

      if (result?.error) {
        const msg =
          result.error.message ||
          result.error.statusText ||
          "Google sign-in route was not found.";
        reportError(
          `${msg} Verify that app.all("/api/auth/*", betterAuthNodeHandler()) is mounted before 404 middleware on ${API_BASE}.`
        );
        setGoogleLoading(false);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to start Google sign-in.";
      reportError(message);
      setGoogleLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col justify-center overflow-x-clip bg-[#FFFDF5] px-4 pt-36 pb-24 text-[#2b2a16] sm:px-6 sm:pt-44">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute top-28 -left-16 h-72 w-72 rounded-full bg-[#e6ecd8]/70 blur-2xl" />
        <div className="absolute top-1/2 -right-20 h-80 w-80 rounded-full bg-[#fae3d9]/65 blur-2xl" />
        <div className="absolute bottom-10 left-1/3 h-56 w-56 rounded-full bg-[#f9e7a8]/55 blur-2xl" />
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 text-center lg:col-span-5 lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#394d22]/30 bg-[#e6ecd8]/80 px-4 py-1.5 font-mono text-[11px] font-bold tracking-widest text-[#394d22] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#de5b2d]" />
            <span>pantry pass</span>
          </div>

          <h1 className="text-4xl font-black leading-[1.06] tracking-tight text-[#2b2a16] sm:text-5xl">
            {mode === "sign-in"
              ? "Peek inside your basket."
              : "Claim a fresh crate."}
          </h1>

          <p className="text-sm leading-relaxed text-[#556B2F] sm:text-base">
            {mode === "sign-in"
              ? "Hop back in for same-day produce, saved carts, and live delivery status."
              : "Pick a shopper pass or open a store-manager desk—both sync straight to MongoDB."}
          </p>

          <div className="mx-auto flex max-w-sm items-center gap-3 rounded-[2rem] border-[1.5px] border-[#394d22]/20 bg-white/80 px-5 py-4 text-left shadow-[0_12px_30px_-14px_rgba(57,77,34,0.22)] backdrop-blur-sm lg:mx-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fae3d9] text-[#de5b2d]">
              <ShoppingBasket className="h-5 w-5" />
            </span>
            <p className="text-xs leading-snug text-[#394d22]">
              Crisp greens, zero clutter, and one login for customers, managers & admins.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="relative rounded-[2.75rem] border-[1.5px] border-[#394d22]/25 bg-white/95 p-6 shadow-[0_24px_60px_-20px_rgba(57,77,34,0.32)] backdrop-blur-md sm:p-9">
            <div className="mb-7 grid grid-cols-2 gap-1 rounded-full bg-[#f3efe2] p-1.5 ring-1 ring-[#394d22]/15">
              <button
                type="button"
                onClick={() => switchMode("sign-in")}
                className={`cursor-pointer rounded-full py-2.5 font-mono text-xs font-bold tracking-wider uppercase transition-colors duration-150 ${
                  mode === "sign-in"
                    ? "bg-[#556B2F] text-[#FFFDF5] shadow-sm"
                    : "text-[#394d22]/70 hover:text-[#2b2a16]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("sign-up")}
                className={`cursor-pointer rounded-full py-2.5 font-mono text-xs font-bold tracking-wider uppercase transition-colors duration-150 ${
                  mode === "sign-up"
                    ? "bg-[#de5b2d] text-[#FFFDF5] shadow-sm"
                    : "text-[#394d22]/70 hover:text-[#2b2a16]"
                }`}
              >
                Sign Up
              </button>
            </div>

            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              <AnimatePresence mode="wait">
                {mode === "sign-up" && (
                  <motion.div
                    key="signup-fields"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRole("customer")}
                        className={`flex cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] py-2.5 font-mono text-xs font-bold transition ${
                          role === "customer"
                            ? "border-[#556B2F] bg-[#e6ecd8] text-[#2b2a16]"
                            : "border-[#394d22]/15 bg-[#FFFDF5] text-[#556B2F] hover:bg-[#f7f4e8]"
                        }`}
                      >
                        <User className="h-3.5 w-3.5" />
                        <span>Customer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole("manager")}
                        className={`flex cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] py-2.5 font-mono text-xs font-bold transition ${
                          role === "manager"
                            ? "border-[#de5b2d] bg-[#fae3d9]/80 text-[#2b2a16]"
                            : "border-[#394d22]/15 bg-[#FFFDF5] text-[#556B2F] hover:bg-[#f7f4e8]"
                        }`}
                      >
                        <Store className="h-3.5 w-3.5" />
                        <span>Store Manager</span>
                      </button>
                    </div>

                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#556B2F]" />
                      <input
                        id="fullName"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full rounded-full border-[1.5px] border-[#394d22]/20 bg-[#FFFDF5] py-3 pr-4 pl-11 text-sm outline-none transition focus:border-[#556B2F] focus:ring-4 focus:ring-[#556B2F]/10"
                      />
                    </div>

                    {role === "manager" && (
                      <div className="relative">
                        <Store className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#de5b2d]" />
                        <input
                          id="storeName"
                          type="text"
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                          placeholder="Grocery store name (e.g. GreenBasket Rajshahi)"
                          className="w-full rounded-full border-[1.5px] border-[#394d22]/20 bg-[#FFFDF5] py-3 pr-4 pl-11 text-sm outline-none transition focus:border-[#556B2F] focus:ring-4 focus:ring-[#556B2F]/10"
                        />
                      </div>
                    )}

                    <div className="space-y-3 rounded-[2rem] border-[1.5px] border-dashed border-[#394d22]/25 bg-[#fbf9f2] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold tracking-wider text-[#556B2F] uppercase">
                          Avatar (optional)
                        </span>
                        <div className="inline-flex rounded-full bg-[#efece0] p-0.5 font-mono text-[10px] font-bold">
                          <button
                            type="button"
                            onClick={() => setImageInputMode("upload")}
                            className={`cursor-pointer rounded-full px-3 py-1 ${
                              imageInputMode === "upload"
                                ? "bg-[#556B2F] text-[#FFFDF5]"
                                : "text-[#394d22]"
                            }`}
                          >
                            Upload
                          </button>
                          <button
                            type="button"
                            onClick={() => setImageInputMode("url")}
                            className={`cursor-pointer rounded-full px-3 py-1 ${
                              imageInputMode === "url"
                                ? "bg-[#556B2F] text-[#FFFDF5]"
                                : "text-[#394d22]"
                            }`}
                          >
                            URL
                          </button>
                        </div>
                      </div>

                      {imageInputMode === "upload" ? (
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#e6ecd8] px-4 py-2 font-mono text-xs font-bold text-[#2b2a16] transition hover:bg-[#d8e3c2]">
                          {uploadingImage ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4" />
                          )}
                          <span>
                            {uploadingImage ? "Uploading..." : "Pick photo"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                      ) : (
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Link2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#556B2F]" />
                            <input
                              type="url"
                              value={urlDraft}
                              onChange={(e) => {
                                setUrlDraft(e.target.value);
                                updatePreviewUrl(e.target.value.trim());
                              }}
                              placeholder="https://..."
                              className="w-full rounded-full border border-[#394d22]/20 bg-white py-2 pr-3 pl-10 text-xs outline-none focus:border-[#556B2F]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleApplyUrl}
                            className="cursor-pointer rounded-full bg-[#556B2F] px-4 py-2 font-mono text-xs font-bold text-[#FFFDF5]"
                          >
                            Set
                          </button>
                        </div>
                      )}

                      {imageUrl && (
                        <div className="flex items-center gap-3 pt-1">
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#556B2F] bg-white">
                            {!previewError && (
                              <img
                                ref={previewImgRef}
                                src={imageUrl}
                                alt="Avatar preview"
                                onError={() => setPreviewError(true)}
                                style={{
                                  transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
                                }}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div className="flex-1 space-y-1.5">
                            <div className="flex items-center justify-between font-mono text-[10px] text-[#556B2F]">
                              <span>Zoom {zoom.toFixed(1)}x</span>
                              <button
                                type="button"
                                onClick={resetAdjustment}
                                className="inline-flex cursor-pointer items-center gap-1 text-[#de5b2d]"
                              >
                                <RotateCcw className="h-3 w-3" /> Reset
                              </button>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={2.4}
                              step={0.1}
                              value={zoom}
                              onChange={(e) =>
                                setZoom(parseFloat(e.target.value))
                              }
                              className="w-full accent-[#556B2F]"
                            />
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min={-25}
                                max={25}
                                value={offsetX}
                                onChange={(e) =>
                                  setOffsetX(parseInt(e.target.value, 10))
                                }
                                className="w-1/2 accent-[#394d22]"
                              />
                              <input
                                type="range"
                                min={-25}
                                max={25}
                                value={offsetY}
                                onChange={(e) =>
                                  setOffsetY(parseInt(e.target.value, 10))
                                }
                                className="w-1/2 accent-[#394d22]"
                              />
                              <button
                                type="button"
                                onClick={handleSaveAdjustedCrop}
                                disabled={applyingCrop || previewError}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#e6ecd8] px-3 py-1 font-mono text-[10px] font-bold text-[#2b2a16]"
                              >
                                <Crop className="h-3 w-3" /> Save
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#556B2F]" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-full border-[1.5px] border-[#394d22]/20 bg-[#FFFDF5] py-3 pr-4 pl-11 text-sm outline-none transition focus:border-[#556B2F] focus:ring-4 focus:ring-[#556B2F]/10"
                />
              </div>

              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#556B2F]" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "sign-up" ? "6+ chars, A-Z & a-z" : "Password"
                  }
                  className="w-full rounded-full border-[1.5px] border-[#394d22]/20 bg-[#FFFDF5] py-3 pr-11 pl-11 text-sm outline-none transition focus:border-[#556B2F] focus:ring-4 focus:ring-[#556B2F]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute top-1/2 right-4 -translate-y-1/2 cursor-pointer text-[#556B2F]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {mode === "sign-in" && (
                <div className="flex justify-end px-2">
                  <Link
                    href="/forgot-password"
                    className="font-mono text-[11px] font-semibold text-[#de5b2d] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              )}

              {feedback && (
                <div
                  className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold ${
                    feedback.type === "success"
                      ? "bg-[#e6ecd8] text-[#2b2a16]"
                      : "bg-[#fae3d9] text-[#b83b14]"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting || uploadingImage || applyingCrop || googleLoading
                }
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#556B2F] py-3.5 font-mono text-xs font-bold tracking-widest text-[#FFFDF5] uppercase shadow-[0_10px_24px_-8px_rgba(85,107,47,0.65)] transition hover:-translate-y-0.5 hover:bg-[#de5b2d] disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>
                      {mode === "sign-in"
                        ? "Sign In"
                        : `Create ${role} pass`}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#394d22]/15" />
              <span className="font-mono text-[10px] tracking-widest text-[#556B2F] uppercase">
                or
              </span>
              <span className="h-px flex-1 bg-[#394d22]/15" />
            </div>

            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={googleLoading || submitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-[1.5px] border-[#394d22]/20 bg-[#FFFDF5] py-3 font-mono text-xs font-bold text-[#2b2a16] transition hover:bg-[#f3efe2]"
            >
              {googleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleLogoMark />
              )}
              <span>Continue with Google</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}