import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { TriangleAlert } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { showMessage } from "@/lib/showMessage";
import { deleteAccount } from "../services/accountService";
import { useSettingsForm } from "../hooks/useSettingsForm";
import { TextField } from "./fields";

function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const { clearUser } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const { pending, fieldErrors, setFieldErrors, run } = useSettingsForm();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !pending) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [pending, onClose]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!password) {
      setFieldErrors({ password: "Enter your password to confirm" });
      return;
    }
    void run(async () => {
      await deleteAccount(password);
      clearUser();
      showMessage("success", "Your account has been deleted");
      navigate("/", { replace: true });
    });
  }

  return (
    <div
      className="fixed inset-0 z-110 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !pending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        aria-describedby="delete-account-description"
        className="w-full rounded-t-[30px] bg-white px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3 shadow-xl sm:max-w-md sm:rounded-xl sm:p-7"
      >
        <div className="mx-auto mb-6 h-1.5 w-16 rounded-full bg-muted sm:hidden" />
        <h2 id="delete-account-title" className="text-lg font-semibold text-slate-900">
          Delete your account?
        </h2>
        <p id="delete-account-description" className="mt-1 text-sm text-slate-600">
          This permanently deletes your account, all your Events and their Attendees. It can't be undone.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <TextField
            ref={inputRef}
            id="delete-account-password"
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            error={fieldErrors.password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Delete my account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DeleteAccountCard() {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
          <TriangleAlert className="size-5" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-semibold text-slate-900">Delete account</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            Permanently remove your account and everything in it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-10 items-center rounded-lg border border-red-300 px-4 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Delete account
        </button>
      </div>
      {open && <DeleteAccountDialog onClose={() => setOpen(false)} />}
    </div>
  );
}
