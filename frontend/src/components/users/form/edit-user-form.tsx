import { useState } from "react";
import { Form } from "@/components/ui/form.tsx";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiClient } from "@/lib/api.ts";
import { ensureOk, errorDetail } from "@/lib/api-error.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { Button } from "@/components/ui/button.tsx";
import { AccountAccessFields } from "@/components/users/form/account-access-fields.tsx";
import { DetailsFields } from "@/components/users/form/details-fields.tsx";
import { RevokeOwnAdminAccessDialog } from "@/components/roles/revoke-own-admin-access-dialog.tsx";
import { User } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const formSchema = z.object({
  email: z.string().trim().email(),
  isActive: z.boolean(),
  isAdmin: z.boolean(),
});

type UserFormSchema = z.infer<typeof formSchema>;
const api = new ApiClient(authenticationProviderInstance);

export interface EditUserFormProps {
  user: User;
  onUserUpdated: () => void;
}

export function EditUserForm({ user, onUserUpdated }: EditUserFormProps) {
  const { account, setAccount } = useApplicationContext()!;
  const isOwnAccount = account?.email === user.email;
  const [valuesAwaitingConfirmation, setValuesAwaitingConfirmation] = useState<UserFormSchema | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<UserFormSchema>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: user.email,
      isActive: user.isActive,
      isAdmin: user.isAdmin
    }
  });

  const save = async (values: UserFormSchema) => {
    await ensureOk(await api.users().updateUser(user.id, values));
    setError(null);
    if (isOwnAccount) {
      api.getAccount().then(setAccount).catch(console.error);
    }
    onUserUpdated();
    form.reset();
  }

  const update = async (values: UserFormSchema) => {
    setError(null);
    try {
      await save(values);
    } catch (saveError) {
      setError(errorDetail(saveError, "Could not update this user."));
    }
  }

  const handleSubmit = async (values: UserFormSchema) => {
    const revokesOwnAdminAccess = isOwnAccount && user.isAdmin && !values.isAdmin;
    if (revokesOwnAdminAccess) {
      setValuesAwaitingConfirmation(values);
      return;
    }
    await update(values);
  }

  const confirmRevokingOwnAdminAccess = async () => {
    if (valuesAwaitingConfirmation) {
      await save(valuesAwaitingConfirmation);
    }
  }

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DetailsFields form={form} />
          <AccountAccessFields form={form} />
          <Button type="submit">Update</Button>
        </form>
      </Form>
      <RevokeOwnAdminAccessDialog
        open={valuesAwaitingConfirmation !== null}
        onConfirm={confirmRevokingOwnAdminAccess}
        onCancel={() => setValuesAwaitingConfirmation(null)}
      />
    </>
  )
}
