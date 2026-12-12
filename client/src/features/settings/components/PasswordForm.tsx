import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { showMessage } from "@/lib/showMessage";
import { changePassword } from "../services/accountService";
import { useSettingsForm } from "../hooks/useSettingsForm";
import { SESSIONS_KEY } from "../queryKeys";
import SettingsCard from "./SettingsCard";
import { SubmitButton, TextField } from "./fields";

const PASSWORD_MIN_LENGTH = 8;
const empty = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function PasswordForm() {
  const [values, setValues] = useState(empty);
  const { pending, fieldErrors, setFieldErrors, run } = useSettingsForm();
  const queryClient = useQueryClient();

  const set = (field: keyof typeof empty) => (e: { target: { value: string } }) =>
    setValues((prev) => ({ ...prev, [field]: e.target.value }));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const errors: Record<string, string> = {};
    if (!values.currentPassword) errors.currentPassword = "Enter your current password";
    if (values.newPassword.length < PASSWORD_MIN_LENGTH) {
      errors.newPassword = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
    }
    if (values.confirmPassword !== values.newPassword) errors.confirmPassword = "Passwords don't match";
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    void run(async () => {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      setValues(empty);
      void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
      showMessage("success", "Password changed. Your other devices have been signed out.");
    });
  }

  return (
    <SettingsCard
      title="Password"
      description="Changing your password signs you out everywhere except this browser."
    >
      <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="settings-current-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={values.currentPassword}
          error={fieldErrors.currentPassword}
          onChange={set("currentPassword")}
          className="sm:col-span-2"
        />
        <TextField
          id="settings-new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={values.newPassword}
          error={fieldErrors.newPassword}
          onChange={set("newPassword")}
        />
        <TextField
          id="settings-confirm-password"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={set("confirmPassword")}
        />
        <div className="sm:col-span-2">
          <SubmitButton pending={pending}>Change password</SubmitButton>
        </div>
      </form>
    </SettingsCard>
  );
}
