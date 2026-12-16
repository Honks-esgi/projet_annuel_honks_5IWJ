import Script from "next/script";

export function UmamiScript() {
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();
  const src = process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim();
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
