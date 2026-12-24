"use client";

import React, { useEffect, useState } from "react";

interface FullscreenLoaderProps {
  /** Optional delay in ms to keep the splash visible for visual impact */
  minLoadingTime?: number;
  /** Optional prop for fullScreen mode */
  fullScreen?: boolean;
  /** Optional custom text label */
  label?: string;
}

export default function FullscreenLoader({
  minLoadingTime = 1200,
  fullScreen = true,
  label = "Packing the green basket...",
}: FullscreenLoaderProps) {
  const [mounted, setMounted] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (fullScreen) {
      document.body.style.overflow = "hidden";
    }

    let delayTimeout: ReturnType<typeof setTimeout> | undefined;
    let unmountTimeout: ReturnType<typeof setTimeout> | undefined;
    let finished = false;

    const startFadeOut = () => {
      if (finished) return;
      finished = true;
      setIsFadingOut(true);
      unmountTimeout = setTimeout(() => {
        setMounted(false);
        if (fullScreen) {
          document.body.style.overflow = previousOverflow;
        }
      }, 600);
    };

    const handlePageLoad = () => {
      delayTimeout = setTimeout(startFadeOut, minLoadingTime);
    };

    if (document.readyState === "complete") {
      handlePageLoad();
    } else {
      window.addEventListener("load", handlePageLoad, { once: true });
    }

    return () => {
      window.removeEventListener("load", handlePageLoad);
      if (delayTimeout) clearTimeout(delayTimeout);
      if (unmountTimeout) clearTimeout(unmountTimeout);
      if (fullScreen) {
        document.body.style.overflow = previousOverflow;
      }
    };
  }, [fullScreen, minLoadingTime]);

  if (!mounted) return null;

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes basket-orbit {
              0% { transform: rotate(0deg); filter: blur(2px); }
              50% { transform: rotate(180deg); filter: blur(5px); opacity: 0.88; }
              100% { transform: rotate(360deg); filter: blur(2px); }
            }
            @keyframes sprout-pulse {
              0%, 100% { transform: scale(1); opacity: 0.95; }
              50% { transform: scale(1.16); opacity: 0.72; }
            }
            @keyframes pantry-shimmer {
              100% { transform: translateX(200%); }
            }
          `,
        }}
      />

      <div
        className={`${
          fullScreen
            ? "fixed inset-0 h-screen w-screen"
            : "relative min-h-[300px] w-full h-full"
        } pointer-events-auto z-[99999] flex select-none flex-col items-center justify-center bg-[#FFFDF5] transition-opacity duration-600 ease-out ${
          isFadingOut ? "opacity-0" : "opacity-100"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(rgba(57, 77, 34, 0.14) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-72 w-72 rounded-full bg-[#eef3e2]/90 blur-3xl"
        />

        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Outer Sage Ring */}
          <div
            className="absolute inset-0 rounded-full border-2 border-t-[#556B2F] border-r-transparent border-b-[#394d22]/20 border-l-transparent"
            style={{ animation: "basket-orbit 3s infinite linear" }}
          />

          {/* Inner Terracotta Ring */}
          <div
            className="absolute h-[80%] w-[80%] rounded-full border-[3px] border-t-transparent border-r-[#de5b2d] border-b-transparent border-l-[#de5b2d]/35"
            style={{ animation: "basket-orbit 1.8s infinite linear reverse" }}
          />

          {/* Cream & Olive Core */}
          <div
            className="relative flex h-5 w-5 items-center justify-center rounded-full bg-[#eef3e2] shadow-[0_0_22px_6px_rgba(222,91,45,0.22)] ring-1 ring-[#394d22]/25"
            style={{ animation: "sprout-pulse 2s infinite ease-in-out" }}
          >
            <span className="h-2 w-2 rounded-full bg-[#556B2F]" />
          </div>
        </div>

        <div className="relative mt-8 flex flex-col items-center gap-2">
          <span className="font-mono text-[11px] font-bold tracking-[0.32em] text-[#394d22] uppercase opacity-90">
            {label}
          </span>

          <div className="relative h-[2px] w-16 overflow-hidden rounded-full bg-[#eef3e2]">
            <div
              className="absolute top-0 left-0 h-full w-1/2 -translate-x-full bg-gradient-to-r from-transparent via-[#de5b2d] to-transparent"
              style={{ animation: "pantry-shimmer 1.5s infinite linear" }}
            />
          </div>
        </div>
      </div>
    </>
  );
}