import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CalendarPlus, ImageOff, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/ApiError";
import { showMessage } from "@/lib/showMessage";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useCreateEvent } from "../hooks/useCreateEvent";
import { useUpdateEvent } from "../details/hooks/useUpdateEvent";
import type { EventDetailsResponse } from "../details/types";
import type { CreateEventErrorBody } from "../types";
import {
  DESCRIPTION_MAX_WORDS,
  EMPTY_FORM,
  FIELD_ORDER,
  NAME_MAX_WORDS,
  REQUIRED_MESSAGE,
  STATUS_OPTIONS,
  mapServerFieldErrors,
  toCreateEventPayload,
  toEventFormValues,
  validateField,
  validateForm,
  type CreateEventField,
  type CreateEventFormErrors,
  type CreateEventFormValues,
} from "../validation/createEventForm";
import { NOT_AN_IMAGE_MESSAGE, canLoadImage } from "../validation/imageProbe";
import FormField from "./FormField";
import { errorId, inputClassName, inputStateClassName } from "./formFieldStyles";
import WordLimitTextarea from "./WordLimitTextarea";

const CONNECTION_LOST = "Connection lost. Please try again";
const GENERIC_FAILURE = "Could not create the event. Please try again.";
const EDIT_FAILURE = "Something went wrong. Please try again";

/** Fields whose word limit is checked as the user types, not only on submit. */
const LIVE_FIELDS: CreateEventField[] = ["name", "description"];
/** Fields checked when the user leaves them, so an incomplete URL is flagged early. */
const BLUR_FIELDS: CreateEventField[] = ["registrationLink", "imageUrl"];

function isErrorBody(data: unknown): data is CreateEventErrorBody {
  return typeof data === "object" && data !== null && "error" in data;
}

interface CreateEventModalProps {
  onClose: () => void;
  event?: EventDetailsResponse;
}

/**
 * The Create Event form in a dialog. Validates every field before submitting, shows
 * inline errors next to the fields that need attention, and clears each error as soon
 * as the user fixes it. On success it shows a toast and closes; the dashboard refreshes.
 */
export default function CreateEventModal({ onClose, event }: CreateEventModalProps) {
  const isEditing = Boolean(event);
  const [initialValues] = useState(() =>
    event ? toEventFormValues(event) : EMPTY_FORM,
  );
  const [values, setValues] = useState<CreateEventFormValues>(initialValues);
  const [errors, setErrors] = useState<CreateEventFormErrors>({});
  const [formError, setFormError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  // The image preview loads only once the user leaves the field, not on every keystroke.
  const [previewUrl, setPreviewUrl] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { refreshUser } = useAuth();
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const [isCheckingImage, setIsCheckingImage] = useState(false);
  const isSubmitting =
    createEvent.isPending || updateEvent.isPending || isCheckingImage;

  const baseId = useId();
  const titleId = `${baseId}-title`;
  const fieldId = (field: CreateEventField) => `${baseId}-${field}`;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  function focusFirstError(fieldErrors: CreateEventFormErrors) {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (first) document.getElementById(fieldId(first))?.focus();
  }

  /** Re-checks `fields` against `next`, adding or clearing only those fields' errors. */
  function revalidate(fields: CreateEventField[], next: CreateEventFormValues) {
    setErrors((current) => {
      const updated = { ...current };
      for (const field of fields) {
        const error = validateField(field, next);
        if (error) updated[field] = error;
        else delete updated[field];
      }
      return updated;
    });
  }

  function handleChange(field: CreateEventField, value: string) {
    const next = {
      ...values,
      [field]: value,
      ...(field === "date" && !isEditing ? { endDate: value } : {}),
    } as CreateEventFormValues;
    setValues(next);
    if (field === "imageUrl") setImageFailed(false);

    // Re-check a field that already shows an error so the message disappears once fixed,
    // and check word limits live. The end time depends on the date and start time too.
    const toCheck: CreateEventField[] = [];
    if (errors[field] || LIVE_FIELDS.includes(field)) toCheck.push(field);
    if (field === "eventType" && errors.venue) toCheck.push("venue");
    if (
      (field === "date" || field === "endDate" || field === "startTime") &&
      errors.endTime
    ) {
      toCheck.push("endTime");
    }
    if (toCheck.length > 0) {
      // Live checks only report going over the limit; "required" waits for submit.
      revalidate(
        toCheck.filter((f) => errors[f] || validateField(f, next) !== REQUIRED_MESSAGE),
        next,
      );
    }
  }

  function handleBlur(field: CreateEventField) {
    if (field === "imageUrl") setPreviewUrl(values.imageUrl.trim());
    if (BLUR_FIELDS.includes(field) && values[field].trim()) revalidate([field], values);
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSubmitting) return;
    setFormError("");

    if (
      isEditing &&
      FIELD_ORDER.every((field) => values[field] === initialValues[field])
    ) {
      showMessage("info", "No changes have been made", "edit-event-info");
      onClose();
      return;
    }

    const fieldErrors = validateForm(values, isEditing);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      setFormError("Please fix the highlighted fields before submitting.");
      focusFirstError(fieldErrors);
      return;
    }

    // A link to a web page passes the URL check but can't be shown as an image.
    const imageChanged =
      !isEditing ||
      values.imageUrl.trim() !== initialValues.imageUrl.trim();
    if (imageChanged) {
      setIsCheckingImage(true);
      const isImage = await canLoadImage(values.imageUrl.trim());
      setIsCheckingImage(false);
      if (!isImage) {
        const imageErrors = { imageUrl: NOT_AN_IMAGE_MESSAGE };
        setErrors(imageErrors);
        setFormError("Please fix the highlighted fields before submitting.");
        focusFirstError(imageErrors);
        return;
      }
    }

    try {
      if (event) {
        await updateEvent.mutateAsync({
          eventId: event.id,
          userId: event.userId,
          payload: toCreateEventPayload(values),
        });
        showMessage("success", "Event updated successfully", "edit-event-success");
      } else {
        await createEvent.mutateAsync(toCreateEventPayload(values));
        showMessage("success", "Event created successfully", "create-event-success");
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && isErrorBody(error.data)) {
        const serverErrors = mapServerFieldErrors(error.data.fields ?? {});
        setErrors(serverErrors);
        setFormError(error.data.error);
        focusFirstError(serverErrors);
        return;
      }

      if (error instanceof ApiError && error.status === 401) {
        showMessage(
          "error",
          "Your session has expired. Please sign in again.",
          isEditing ? "edit-event-error" : "create-event-error",
        );
        onClose();
        void refreshUser();
        return;
      }

      // apiFetch throws an ApiError without a status when the request never reached the server.
      const message =
        error instanceof ApiError && error.status === undefined
          ? CONNECTION_LOST
          : isEditing
            ? EDIT_FAILURE
            : GENERIC_FAILURE;
      setFormError(message);
      showMessage(
        "error",
        message,
        isEditing ? "edit-event-error" : "create-event-error",
      );
      // Bring the message at the top of the form into view.
      scrollAreaRef.current?.scrollTo?.({ top: 0, behavior: "smooth" });
    }
  }

  /** Props shared by every plain input: id, value, change/blur handlers and error wiring. */
  function inputProps(field: CreateEventField, required = true) {
    const invalid = Boolean(errors[field]);
    return {
      id: fieldId(field),
      name: field,
      value: values[field],
      onChange: (event: { target: { value: string } }) => handleChange(field, event.target.value),
      onBlur: () => handleBlur(field),
      required,
      "aria-required": required,
      "aria-invalid": invalid,
      "aria-describedby": invalid ? errorId(fieldId(field)) : undefined,
      className: cn(inputClassName, inputStateClassName(invalid)),
    };
  }

  const imageUrl = values.imageUrl.trim();
  const showImagePreview =
    previewUrl === imageUrl && /^https?:\/\/\S+$/i.test(imageUrl) && !errors.imageUrl;

  return (
    <div
      className="fixed inset-0 z-110 flex items-center justify-center bg-black/40 p-0 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-dvh w-full flex-col bg-white sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-xl sm:shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 sm:px-8">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <CalendarPlus className="size-5 text-primary" strokeWidth={1.8} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold text-slate-800">
              {isEditing ? "Edit Event" : "Create an Event"}
            </h2>
            <p className="text-xs text-slate-500">
              Fields marked with <span className="text-red-500">*</span> are required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={isEditing ? "Close edit event form" : "Close create event form"}
            className="text-slate-400 transition-colors hover:text-slate-700 disabled:opacity-50"
          >
            <X className="size-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div ref={scrollAreaRef} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <FormField id={fieldId("name")} label="Event Name" required error={errors.name}>
              <WordLimitTextarea
                id={fieldId("name")}
                value={values.name}
                onChange={(value) => handleChange("name", value)}
                limit={NAME_MAX_WORDS}
                rows={1}
                singleLine
                required
                placeholder="e.g. Community Demo Night"
                invalid={Boolean(errors.name)}
                describedBy={errors.name ? errorId(fieldId("name")) : undefined}
              />
            </FormField>

            {isEditing && (
              <FormField
                id={fieldId("eventType")}
                label="Event Type"
                required
                error={errors.eventType}
              >
                <select {...inputProps("eventType")}>
                  <option value="physical">Physical</option>
                  <option value="virtual">Virtual</option>
                </select>
              </FormField>
            )}

            <FormField
              id={fieldId("venue")}
              label="Event Venue"
              required={values.eventType !== "virtual"}
              error={errors.venue}
            >
              <input
                type="text"
                placeholder="e.g. Town Hall, 1 Main St"
                {...inputProps("venue", values.eventType !== "virtual")}
              />
            </FormField>

            <div className={`grid gap-5 ${isEditing ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
              <FormField id={fieldId("date")} label="Event Date" required error={errors.date}>
                <input type="date" {...inputProps("date")} />
              </FormField>
              {isEditing && (
                <FormField
                  id={fieldId("endDate")}
                  label="End Date"
                  required
                  error={errors.endDate}
                >
                  <input type="date" {...inputProps("endDate")} />
                </FormField>
              )}
              <FormField
                id={fieldId("startTime")}
                label="Start Time"
                required
                error={errors.startTime}
              >
                <input type="time" {...inputProps("startTime")} />
              </FormField>
              <FormField id={fieldId("endTime")} label="End Time" required error={errors.endTime}>
                <input type="time" {...inputProps("endTime")} />
              </FormField>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <FormField
                id={fieldId("expectedAttendance")}
                label="Expected Attendees"
                required
                error={errors.expectedAttendance}
              >
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  placeholder="e.g. 100"
                  {...inputProps("expectedAttendance")}
                />
              </FormField>

              <FormField
                id={fieldId("ticketPrice")}
                label="Ticket Price (USD)"
                required
                error={errors.ticketPrice}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                    $
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.01}
                    placeholder="0.00"
                    {...inputProps("ticketPrice")}
                    className={cn(inputProps("ticketPrice").className, "pl-7")}
                  />
                </div>
              </FormField>

              <FormField id={fieldId("status")} label="Event Status" required error={errors.status}>
                <select {...inputProps("status")}>
                  <option value="" disabled>
                    Select a status
                  </option>
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <FormField
              id={fieldId("description")}
              label="Event Description"
              required
              error={errors.description}
            >
              <WordLimitTextarea
                id={fieldId("description")}
                value={values.description}
                onChange={(value) => handleChange("description", value)}
                limit={DESCRIPTION_MAX_WORDS}
                rows={4}
                required
                placeholder="What is this event about?"
                invalid={Boolean(errors.description)}
                describedBy={errors.description ? errorId(fieldId("description")) : undefined}
              />
            </FormField>

            <FormField
              id={fieldId("registrationLink")}
              label="Registration Link"
              error={errors.registrationLink}
              hint="Where attendees can sign up, e.g. https://example.com/register"
            >
              <input
                type="url"
                inputMode="url"
                placeholder="https://"
                {...inputProps("registrationLink", false)}
              />
            </FormField>

            <FormField
              id={fieldId("imageUrl")}
              label="Event Image URL"
              required
              error={errors.imageUrl}
              hint="A link to an image shown next to the event"
            >
              <div className="flex items-start gap-3">
                <input
                  type="url"
                  inputMode="url"
                  placeholder="https://example.com/image.jpg"
                  {...inputProps("imageUrl")}
                />
                {showImagePreview && (
                  <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    {imageFailed ? (
                      <ImageOff className="size-4 text-slate-400" aria-label="Image could not be loaded" />
                    ) : (
                      <img
                        src={imageUrl}
                        alt="Event image preview"
                        className="size-full object-cover"
                        onError={() => {
                          setImageFailed(true);
                          setErrors((current) => ({ ...current, imageUrl: NOT_AN_IMAGE_MESSAGE }));
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </FormField>
          </div>

          {/* Footer */}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:gap-3 sm:px-8 sm:pb-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-11 rounded-lg border border-slate-300 bg-white px-6 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting
                ? isEditing
                  ? "Saving..."
                  : "Creating..."
                : isEditing
                  ? "Save"
                  : "Create Event"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
