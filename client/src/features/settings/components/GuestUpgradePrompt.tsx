import { Lock } from "lucide-react";
import { useSignUpModal } from "@/features/auth/context/SignUpModalContext";

type GuestUpgradePromptProps = {
  /** What signing up unlocks, e.g. "change your email". */
  feature: string;
};

/** Shown in place of credential settings: a Guest has no email or password yet. */
export default function GuestUpgradePrompt({ feature }: GuestUpgradePromptProps) {
  const { openSignUp } = useSignUpModal();

  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-5 sm:flex-row sm:items-center md:p-6">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Lock className="size-5" />
      </div>
      <div className="flex-1">
        <p className="font-medium text-slate-900">You're using a Guest account</p>
        <p className="mt-0.5 text-sm text-slate-600">
          Sign up to {feature}. You'll keep all your Events and Attendees.
        </p>
      </div>
      <button
        type="button"
        onClick={openSignUp}
        className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90"
      >
        Sign up to unlock
      </button>
    </div>
  );
}
