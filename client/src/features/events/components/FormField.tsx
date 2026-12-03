import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { errorId } from "./formFieldStyles";

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

/** A label (with a red asterisk when required), the input, and its inline error. */
export default function FormField({
  id,
  label,
  required = false,
  error,
  hint,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-left text-sm font-medium text-slate-800">
        {label}
        {required ? (
          <span className="text-red-500" aria-hidden="true">
            {" "}*
          </span>
        ) : (
          <span className="font-normal text-slate-500"> (optional)</span>
        )}
      </label>

      {children}

      {error ? (
        <p id={errorId(id)} className="text-left text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="text-left text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
