import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";
import { errorId, inputClassName, inputStateClassName } from "@/features/events/components/formFieldStyles";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

/** A labelled settings input with its inline error. */
export function TextField({ id, label, error, className, ref, ...input }: TextFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId(id) : undefined}
        className={cn(inputClassName, inputStateClassName(Boolean(error)))}
        {...input}
      />
      {error && (
        <p id={errorId(id)} className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

type SubmitButtonProps = {
  pending: boolean;
  children: string;
  variant?: "primary" | "danger";
};

export function SubmitButton({ pending, children, variant = "primary" }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium text-white transition-colors disabled:opacity-60",
        variant === "danger" ? "bg-red-600 hover:bg-red-700" : "bg-primary hover:bg-primary/90",
      )}
    >
      {children}
    </button>
  );
}
