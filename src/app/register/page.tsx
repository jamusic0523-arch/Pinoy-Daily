import { AuthForm } from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <AuthForm mode="register" />
    </div>
  );
}
