import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Input } from "@/components/ui/input.tsx";
import { AuthHeading } from "@/components/util/auth-layout.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { ApiClient } from "@/lib/api.ts";
import { ApiError } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useReturnFocus } from "@/lib/use-return-focus.ts";

const api = new ApiClient(authenticationProviderInstance);

const ERROR_ID = "sign-in-error";
const FAILURES = {
  credentials: "Incorrect email or password. Check both and try again.",
  unavailable: "Signing in didn't work. Try again in a moment.",
};

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
});

function returnPath(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return '/';
  }
  return next;
}

export function LoginForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [failure, setFailure] = useState<{ reason: keyof typeof FAILURES; count: number } | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });
  const isPending = form.formState.isSubmitting || isSignedIn;
  const rejected = failure?.reason === "credentials" && { "aria-invalid": true, "aria-describedby": ERROR_ID };

  const submitRef = useReturnFocus(isPending);

  const fail = (reason: keyof typeof FAILURES) => {
    setFailure((previous) => ({ reason, count: (previous?.count ?? 0) + 1 }));
  };

  const signIn = async ({ email, password }: z.infer<typeof schema>) => {
    try {
      authenticationProviderInstance.login(await api.login(email, password));
    } catch (error) {
      if (error instanceof ApiError && error.response.status === 401) {
        fail("credentials");
        form.setValue("password", "");
        form.setFocus("password");
      } else {
        fail("unavailable");
      }
      return;
    }
    setIsSignedIn(true);
    navigate(returnPath(searchParams.get("next")), { replace: true, state: { isReturning: true } });
  };

  return (
    <>
      <AuthHeading title="Sign in">
        {failure ? (
          // The key makes a screen reader announce the same failure again.
          <p key={failure.count} id={ERROR_ID} role="alert" className="text-status-danger-text">
            {FAILURES[failure.reason]}
          </p>
        ) : (
          <p>
            {searchParams.get("expired") === "1"
              ? "Your session expired. Sign in again to go back to where you were."
              : "Sign in with your email and password."}
          </p>
        )}
      </AuthHeading>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(signIn, () => setFailure(null))} noValidate className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="name@company.com"
                    autoCapitalize="none"
                    autoComplete="username"
                    autoCorrect="off"
                    {...field}
                    {...(!fieldState.error && rejected)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="current-password" {...field} {...(!fieldState.error && rejected)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button ref={submitRef} type="submit" disabled={isPending}>
            {isPending && <Spinner />}
            Sign in
          </Button>
        </form>
      </Form>
      <p className="text-center text-small text-fg-tertiary">Forgot your password? An admin can reset it in People.</p>
    </>
  );
}
