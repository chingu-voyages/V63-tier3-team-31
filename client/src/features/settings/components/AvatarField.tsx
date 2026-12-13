import { useRef, useState, type ChangeEvent } from "react";
import { Camera } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { showMessage } from "@/lib/showMessage";
import { removeAvatar, updateAvatar } from "../services/accountService";
import { resizeImage } from "../services/resizeImage";
import { useSettingsForm } from "../hooks/useSettingsForm";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

function initials(name: string | null | undefined) {
  const letters = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
  return letters || "?";
}

export default function AvatarField() {
  const { user, updateUser } = useAuth();
  const { pending, fieldErrors, setFieldErrors, run } = useSettingsForm();
  const [typeError, setTypeError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const error = typeError || fieldErrors.image;

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setFieldErrors({});
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setTypeError("Choose a PNG, JPEG, WebP or GIF image");
      return;
    }
    setTypeError("");

    void run(async () => {
      updateUser(await updateAvatar(await resizeImage(file)));
      showMessage("success", "Profile picture updated");
    });
  }

  function handleRemove() {
    setTypeError("");
    void run(async () => {
      updateUser(await removeAvatar());
      showMessage("success", "Profile picture removed");
    });
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      {user?.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt="Profile picture"
          className="size-20 rounded-full object-cover ring-1 ring-border"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex size-20 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary"
        >
          {initials(user?.name)}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor="settings-avatar"
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 has-[:disabled]:opacity-60"
          >
            <Camera className="size-4" />
            Upload picture
            <input
              ref={inputRef}
              id="settings-avatar"
              type="file"
              accept={ACCEPTED_TYPES.join(",")}
              disabled={pending}
              onChange={handleFile}
              className="sr-only"
            />
          </label>
          {user?.avatarUrl && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={pending}
              className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              Remove picture
            </button>
          )}
        </div>
        {error ? (
          <p className="text-xs font-medium text-red-600">{error}</p>
        ) : (
          <p className="text-xs text-slate-500">Square images work best. We'll crop and resize it for you.</p>
        )}
      </div>
    </div>
  );
}
