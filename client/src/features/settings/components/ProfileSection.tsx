import { useState, type FormEvent } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { showMessage } from "@/lib/showMessage";
import { updateProfile } from "../services/accountService";
import { useSettingsForm } from "../hooks/useSettingsForm";
import AvatarField from "./AvatarField";
import SettingsCard from "./SettingsCard";
import { SubmitButton, TextField } from "./fields";

export default function ProfileSection() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const { pending, fieldErrors, run } = useSettingsForm();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      updateUser(await updateProfile({ name: name.trim() }));
      showMessage("success", "Profile updated");
    });
  }

  return (
    <>
      <SettingsCard title="Profile picture" description="Helps you recognise your account at a glance.">
        <AvatarField />
      </SettingsCard>

      <SettingsCard title="Profile information" description="How you appear across EventSphere.">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <TextField
            id="settings-name"
            label="Name"
            autoComplete="name"
            value={name}
            error={fieldErrors.name}
            onChange={(e) => setName(e.target.value)}
          />
          <SubmitButton pending={pending}>Save profile</SubmitButton>
        </form>
      </SettingsCard>
    </>
  );
}
