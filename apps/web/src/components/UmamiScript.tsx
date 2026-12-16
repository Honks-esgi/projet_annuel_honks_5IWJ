import Script from "next/script";
import { connection } from "next/server";

export async function UmamiScript() {
  try {
    await connection();
  } catch {
    // Allow static/test rendering when request context is unavailable
  }

  const websiteId = (
    process.env.UMAMI_WEBSITE_ID || process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID
  )?.trim();
  const baseUrl = process.env.UMAMI_URL?.trim();
  const src =
    process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim() ||
    (baseUrl ? `${baseUrl.replace(/\/$/, "")}/script.js` : "");

  if (!websiteId || !src) return null;

  return (
    <Script
      defer
      src={src}
      data-website-id={websiteId}
      strategy="afterInteractive"
    />
  );
}
