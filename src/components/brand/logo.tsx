import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  subtitle?: string;
}

export function BrandLogo({ className, compact = false, subtitle }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 36 36"
        fill="none"
        className="h-7 w-7 shrink-0"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#18181B" />
        <path
          d="M11.8 25L18 10.5L24.2 25H21L19.6 21.6H16.4L15 25H11.8ZM17.3 19H18.7L18 17.1L17.3 19Z"
          fill="#FFFFFF"
        />
        <circle cx="26.5" cy="9.5" r="2.5" fill="#10B981" />
      </svg>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-[#09090B]">
            SaintekAchieve
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[11px] font-normal text-[#71717A]">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
