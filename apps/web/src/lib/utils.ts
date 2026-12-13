import type { AdminUser } from "@/types/admin";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function mapUserStatus(status: AdminUser["status"]) {
  if (status === "ONLINE") return "online" as const;
  if (status === "AWAY") return "absent" as const;
  return "offline" as const;
}

export function toSafeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
