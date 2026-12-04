import { useSignUpModal } from "../context/SignUpModalContext";

export default function GuestModeBadge() {
  const { openSignUp } = useSignUpModal();

  return (
    <div className="flex items-center rounded-full border-0 px-0 py-0 sm:border sm:border-border sm:px-2 sm:py-1">
      <span className="rounded-md bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-800">
        <span className="md:hidden">Guest</span>
        <span className="hidden md:inline">Guest Mode</span>
      </span>

      <button
        type="button"
        onClick={openSignUp}
        className="hidden px-4 py-1.5 font-semibold text-primary hover:underline sm:inline-flex"
      >
        Sign up
      </button>
    </div>
  );
}