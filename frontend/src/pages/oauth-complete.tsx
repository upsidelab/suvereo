import { OAuthComplete } from "@/components/integrations/oauth/oauth-complete.tsx";
import { AuthLayout } from "@/components/util/auth-layout.tsx";

export function OAuthCompletePage() {
  return (
    <AuthLayout variant="centered" showsDocsLink={false}>
      <OAuthComplete />
    </AuthLayout>
  );
}
