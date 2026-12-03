/** Shared input styling and ids for the event form fields. */

export const inputClassName =
  "h-11 w-full rounded-lg border bg-white px-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:ring-2";

/** Border and focus ring for an input, red while it has an error. */
export function inputStateClassName(invalid: boolean) {
  return invalid
    ? "border-red-500 focus:border-red-500 focus:ring-red-500/15"
    : "border-slate-300 focus:border-primary focus:ring-primary/15";
}

export function errorId(id: string) {
  return `${id}-error`;
}
