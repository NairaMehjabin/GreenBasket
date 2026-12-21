"use client";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import AuthFormView from "../components/AuthFormView";

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDF5] pt-28 text-[#2b2a16]">
          <Loader2 className="mb-3 h-9 w-9 animate-spin text-[#de5b2d]" />
          <p className="font-mono text-[10px] font-black tracking-[0.28em] uppercase">
            Preparing sign-in ledger...
          </p>
        </div>
      }
    >
      <AuthFormView initialMode="sign-in" />
    </Suspense>
  );
}