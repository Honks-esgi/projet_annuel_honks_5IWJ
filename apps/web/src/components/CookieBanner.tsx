"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "honks_cookie_consent_v1";
const CONSENT_EVENT = "honks-cookie-consent-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CONSENT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CONSENT_EVENT, callback);
  };
}

function getSnapshot(): boolean {
  try {
    return !window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}

export function CookieBanner() {
  const visible = useSyncExternalStore(subscribe, getSnapshot, () => false);

  if (!visible) return null;

  const choose = (choice: "accepted" | "rejected") => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ choice, updatedAt: new Date().toISOString() }),
      );
      window.dispatchEvent(new Event(CONSENT_EVENT));
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Gestion des cookies"
      className="fixed bottom-4 inset-x-4 z-50 mx-auto max-w-2xl rounded-xl border border-white/15 bg-[#161822]/95 p-4 shadow-2xl backdrop-blur"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-white/80">
          Honks utilise uniquement des traceurs techniques strictement
          nécessaires au fonctionnement du service (aucun cookie publicitaire).{" "}
          <Link
            href="/confidentialite"
            className="underline text-[#ffe600] hover:opacity-80"
          >
            En savoir plus
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-white/85 hover:bg-white/10"
          >
            Refuser
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="rounded-lg bg-[#ffe600] px-3 py-1.5 text-xs font-semibold text-[#12131A] hover:opacity-90"
          >
            Accepter
          </button>
        </div>
      </div>
    </div>
  );
}
