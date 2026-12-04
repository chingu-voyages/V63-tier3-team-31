interface EventTitleProps {
  name: string;
}

export default function EventTitle({ name }: EventTitleProps) {
  const hasLongTitle = name.length > 5;

  return (
    <span className="group/title relative block min-w-0">
      <span
        className="block truncate"
        tabIndex={0}
        aria-describedby={hasLongTitle ? "event-title-tooltip" : undefined}
      >
        {name}
      </span>
      {hasLongTitle && (
        <span
          id="event-title-tooltip"
          role="tooltip"
          className="pointer-events-none invisible absolute left-0 top-full z-20 mt-2 max-w-full rounded-md bg-foreground px-3 py-2 text-sm font-normal text-background opacity-0 shadow-lg transition group-hover/title:visible group-hover/title:opacity-100 group-focus-within/title:visible group-focus-within/title:opacity-100"
        >
          {name}
        </span>
      )}
    </span>
  );
}
