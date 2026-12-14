import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { AlertCircle, X } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ApiError } from "@/lib/ApiError";
import { showMessage } from "@/lib/showMessage";
import { cn } from "@/lib/utils";
import FormField from "@/features/events/components/FormField";
import {
  errorId,
  inputClassName,
  inputStateClassName,
} from "@/features/events/components/formFieldStyles";
import { useAddAttendee } from "../hooks/useAddAttendee";
import { useEditAttendee } from "../hooks/useEditAttendee";
import {
  ATTENDEE_PROMOTIONAL_SOURCES,
  type AttendeePromotionalSource,
  type EventAttendee,
} from "../types";
import {
  EMPTY_ADD_ATTENDEE_FORM,
  toCreateAttendeeInput,
  validateAddAttendeeField,
  validateAddAttendeeForm,
  type AddAttendeeField,
  type AddAttendeeFormErrors,
  type AddAttendeeFormValues,
} from "../validation/addAttendeeForm";

const DUPLICATE_ATTENDEE =
  "This attendee has been registered for the event";
const CONNECTION_LOST = "Connection lost. Please try again";
const SERVER_ERROR = "Something went wrong. Please try again";

interface AddAttendeeDialogProps {
  userId: string | null;
  eventId: string;
  onClose: () => void;
  editingAttendee?: EventAttendee;
}

function getServerFieldErrors(error: ApiError): AddAttendeeFormErrors {
  if (typeof error.data !== "object" || error.data === null || !("fields" in error.data)) {
    return {};
  }

  const fields = error.data.fields;
  if (typeof fields !== "object" || fields === null) return {};

  const errors: AddAttendeeFormErrors = {};
  for (const field of ["name", "email", "promotionalSource"] as const) {
    const message = Reflect.get(fields, field);
    if (typeof message === "string") errors[field] = message;
  }
  return errors;
}

export default function AddAttendeeDialog({
  userId,
  eventId,
  onClose,
  editingAttendee,
}: AddAttendeeDialogProps) {
  const [values, setValues] = useState<AddAttendeeFormValues>(() =>
    editingAttendee
      ? {
          name: editingAttendee.name,
          email: editingAttendee.email ?? "",
          promotionalSource: editingAttendee.promotionalSource ?? "",
        }
      : EMPTY_ADD_ATTENDEE_FORM,
  );
  const [errors, setErrors] = useState<AddAttendeeFormErrors>({});
  const [formError, setFormError] = useState("");
  const addAttendee = useAddAttendee(userId, eventId);
  const editAttendee = useEditAttendee(userId, eventId);
  const { refreshUser } = useAuth();
  const isSubmitting = editingAttendee
    ? editAttendee.isPending
    : addAttendee.isPending;
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const fieldId = (field: AddAttendeeField) => `${baseId}-${field}`;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    nameInputRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  function focusFirstError(fieldErrors: AddAttendeeFormErrors) {
    const first = (["name", "email", "promotionalSource"] as const).find(
      (field) => fieldErrors[field],
    );
    if (first) document.getElementById(fieldId(first))?.focus();
  }

  function handleChange(field: AddAttendeeField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    setFormError("");

    if (errors[field]) {
      const error = validateAddAttendeeField(field, next);
      setErrors((current) => {
        const updated = { ...current };
        if (error) updated[field] = error;
        else delete updated[field];
        return updated;
      });
    }
  }

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const focusableElements = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled])',
    );
    if (!focusableElements?.length) return;

    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setFormError("");
    const fieldErrors = validateAddAttendeeForm(values);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      setFormError("Please fix the highlighted fields before submitting.");
      focusFirstError(fieldErrors);
      return;
    }

    try {
      const input = toCreateAttendeeInput(values);
      if (editingAttendee) {
        await editAttendee.mutateAsync({
          attendeeId: editingAttendee.id,
          input,
        });
      } else {
        await addAttendee.mutateAsync(input);
      }
      showMessage(
        "success",
        editingAttendee
          ? "Attendee updated successfully"
          : "Attendee added successfully",
        editingAttendee
          ? "edit-attendee-success"
          : "add-attendee-success",
      );
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setFormError(DUPLICATE_ATTENDEE);
        return;
      }

      if (error instanceof ApiError && error.status === 400) {
        const serverErrors = getServerFieldErrors(error);
        if (Object.keys(serverErrors).length > 0) {
          setErrors(serverErrors);
          setFormError("Please fix the highlighted fields before submitting.");
          focusFirstError(serverErrors);
          return;
        }
      }

      if (error instanceof ApiError && error.status === 401) {
        showMessage(
          "error",
          "Your session has expired. Please sign in again.",
          editingAttendee ? "edit-attendee-error" : "add-attendee-error",
        );
        onClose();
        void refreshUser();
        return;
      }

      if (error instanceof ApiError && error.status === 404) {
        showMessage(
          "error",
          "Attendee or event not found",
          editingAttendee ? "edit-attendee-error" : "add-attendee-error",
        );
        return;
      }

      const message =
        error instanceof ApiError && error.status === undefined
          ? CONNECTION_LOST
          : SERVER_ERROR;
      showMessage(
        "error",
        message,
        editingAttendee ? "edit-attendee-error" : "add-attendee-error",
      );
    }
  }

  function inputProps(field: AddAttendeeField, required: boolean) {
    const invalid = Boolean(errors[field]);
    return {
      id: fieldId(field),
      name: field,
      value: values[field],
      onChange: (event: { target: { value: string } }) =>
        handleChange(field, event.target.value),
      required,
      "aria-required": required,
      "aria-invalid": invalid,
      "aria-describedby": invalid ? errorId(fieldId(field)) : undefined,
      className: cn(inputClassName, inputStateClassName(invalid)),
    };
  }

  return (
    <div
      className="fixed inset-0 z-110 flex items-center justify-center bg-black/40 p-0 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleDialogKeyDown}
        className="flex h-dvh w-full flex-col bg-card sm:h-auto sm:max-w-lg sm:rounded-xl sm:shadow-xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold text-foreground">
              {editingAttendee ? "Edit Attendee" : "Add Attendee"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Fields marked with <span className="text-destructive">*</span> are
              required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={
              editingAttendee
                ? "Close edit attendee form"
                : "Close add attendee form"
            }
            className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            <X className="size-5" />
          </button>
        </div>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <FormField
              id={fieldId("name")}
              label="Name"
              required
              error={errors.name}
            >
              <input
                ref={nameInputRef}
                type="text"
                autoComplete="name"
                maxLength={100}
                placeholder="Attendee name"
                {...inputProps("name", true)}
              />
            </FormField>

            <FormField
              id={fieldId("email")}
              label="Email address"
              required
              error={errors.email}
            >
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={255}
                placeholder="name@example.com"
                {...inputProps("email", true)}
              />
            </FormField>

            <FormField
              id={fieldId("promotionalSource")}
              label="Promotional source"
              error={errors.promotionalSource}
            >
              <select {...inputProps("promotionalSource", false)}>
                <option value="">Select a source (optional)</option>
                {ATTENDEE_PROMOTIONAL_SOURCES.map(
                  (source: AttendeePromotionalSource) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ),
                )}
              </select>
            </FormField>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-border px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:gap-3 sm:pb-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-11 rounded-lg border border-border bg-background px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              {isSubmitting
                ? editingAttendee
                  ? "Saving..."
                  : "Adding..."
                : editingAttendee
                  ? "Save"
                  : "Add Attendee"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
