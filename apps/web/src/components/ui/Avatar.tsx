import { cn } from "@/lib/utils";

export type AvatarStatus = "online" | "dnd" | "absent" | "offline";
export type AvatarSize = "sm" | "md" | "lg" | "xl";

interface AvatarProps {
  initials: string;
  src?: string;
  alt?: string;
  status?: AvatarStatus;
  size?: AvatarSize;
  showStatus?: boolean;
  className?: string;
}

const sizeClasses: Record<AvatarSize, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-14 w-14 text-base",
  xl: "h-16 w-16 text-lg",
};

const dotSizeClasses: Record<AvatarSize, string> = {
  sm: "h-2.5 w-2.5 border-2",
  md: "h-3 w-3 border-2",
  lg: "h-3.5 w-3.5 border-2",
  xl: "h-4 w-4 border-2",
};

const statusColorClasses: Record<AvatarStatus, string> = {
  online: "bg-status-online",
  dnd: "bg-status-warning",
  absent: "bg-status-danger",
  offline: "bg-text-muted",
};

export function Avatar({
  initials,
  src,
  alt = "Avatar",
  status = "offline",
  size = "md",
  showStatus = true,
  className,
}: AvatarProps) {
  return (
    <div className={cn("relative inline-flex shrink-0", className)}>
      <div
        className={cn(
          "rounded-full bg-elevated border border-subtle flex items-center justify-center font-bold text-text-primary overflow-hidden select-none",
          sizeClasses[size]
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={alt} className="h-full w-full object-cover" />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {showStatus && (
        <span
          aria-label={`Statut : ${status}`}
          className={cn(
            "absolute bottom-0 right-0 rounded-full border-canvas",
            dotSizeClasses[size],
            statusColorClasses[status],
            status === "online" && "animate-pulse-live"
          )}
        />
      )}
    </div>
  );
}
