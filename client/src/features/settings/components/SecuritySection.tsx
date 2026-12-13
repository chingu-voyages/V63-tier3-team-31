import { useAuth } from "@/features/auth/context/AuthContext";
import GuestUpgradePrompt from "./GuestUpgradePrompt";
import PasswordForm from "./PasswordForm";
import SessionList from "./SessionList";

export default function SecuritySection() {
  const { user } = useAuth();
  if (user?.accountType !== "registered") {
    return <GuestUpgradePrompt feature="set a password and manage where you're signed in" />;
  }

  return (
    <>
      <PasswordForm />
      <SessionList />
    </>
  );
}
