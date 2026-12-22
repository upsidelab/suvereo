import { LoginForm } from "@/components/login/login-form.tsx";
import { AuthLayout } from "@/components/util/auth-layout.tsx";

export function LoginPage() {
  return (
    <AuthLayout variant="split">
      <LoginForm />
    </AuthLayout>
  );
}
