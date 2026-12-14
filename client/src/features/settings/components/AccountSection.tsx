import { useState, type FormEvent } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { showMessage } from "@/lib/showMessage";
import { updateEmail } from "../services/accountService";
import { useSettingsForm } from "../hooks/useSettingsForm";
import DeleteAccountCard from "./DeleteAccountCard";
import GuestUpgradePrompt from "./GuestUpgradePrompt";
import SettingsCard from "./SettingsCard";
import { SubmitButton, TextField } from "./fields";

function EmailForm() {
  const { user, updateUser } = useAuth();
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const { pending, fieldErrors, run } = useSettingsForm();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      updateUser(await updateEmail({ email: email.trim(), currentPassword }));
      setEmail("");
      setCurrentPassword("");
      showMessage("success", "Email updated");
    });
  }

  return (
    <SettingsCard title="Email address" description="The email you log in with.">
      <p className="mb-4 text-sm text-slate-600">
        Current email: <span className="font-medium text-slate-900">{user?.email}</span>
      </p>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="settings-new-email"
          label="New email"
          type="email"
          autoComplete="email"
          value={email}
          error={fieldErrors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          id="settings-email-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          error={fieldErrors.currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <div className="sm:col-span-2">
          <SubmitButton pending={pending}>Update email</SubmitButton>
        </div>
      </form>
    </SettingsCard>
  );
}

export default function AccountSection() {
  const { user } = useAuth();
  if (user?.accountType !== "registered") return <GuestUpgradePrompt feature="add an email and password" />;
  return (
    <>
      <EmailForm />
      <DeleteAccountCard />
    </>
  );
}
