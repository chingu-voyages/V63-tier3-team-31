type SkeletonBlockProps = {
  className?: string;
};

export default function SkeletonBlock({
  className = "",
}: SkeletonBlockProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-slate-200 ${className}`}
    />
  );
}