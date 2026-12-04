import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import SkeletonBlock from "./skeleton/SkeletonBlock";

interface EventImageProps {
  src?: string;
  alt: string;
  /** Size of the image area, e.g. "h-44 w-full". */
  className?: string;
}

type LoadState = "loading" | "loaded" | "error";

/**
 * An event's image that never shows a broken box: a pulsing skeleton while it loads,
 * and a placeholder when there is no image or the link doesn't load as an image
 * (for example a link to a web page instead of an image file).
 */
export default function EventImage({ src, alt, className }: EventImageProps) {
  return src ? (
    // A new link starts over from "loading".
    <LoadingImage key={src} src={src} alt={alt} className={className} />
  ) : (
    <ImagePlaceholder className={className} />
  );
}

function LoadingImage({ src, alt, className }: EventImageProps & { src: string }) {
  const [state, setState] = useState<LoadState>("loading");

  if (state === "error") return <ImagePlaceholder className={className} />;

  return (
    <div className={cn("relative overflow-hidden", className)}>
      {state === "loading" && (
        <SkeletonBlock className="absolute inset-0 rounded-none" />
      )}
      <img
        src={src}
        alt={alt}
        onLoad={() => setState("loaded")}
        onError={() => setState("error")}
        className={cn(
          "h-full w-full object-cover transition-opacity duration-300",
          state === "loaded" ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}

function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="No event image"
      className={cn(
        "flex flex-col items-center justify-center gap-2 bg-slate-200 text-slate-400",
        className,
      )}
    >
      <ImageOff className="size-8" strokeWidth={1.5} />
      <span className="text-xs font-medium">Image unavailable</span>
    </div>
  );
}
