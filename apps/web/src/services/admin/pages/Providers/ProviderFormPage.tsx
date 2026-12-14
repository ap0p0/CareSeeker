import { Stack } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  useAdminProviderQuery,
  useCreateAdminProviderMutation,
  useUpdateAdminProviderMutation,
  type AdminDataError,
  type AdminProvider,
} from "../../../../queries/admin";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import ProviderForm from "./ProviderForm";
import {
  EMPTY_PROVIDER_FORM,
  providerFormFromProvider,
  toSaveProviderPayload,
  type ProviderAccountErrors,
  type ProviderAccountForm,
} from "./providerFormModel";
import { providerPath, PROVIDERS_PATH } from "./providerLinks";
import {
  ProviderLoadError,
  ProviderLoading,
  ProviderNotFound,
} from "./ProviderPageStates";

/** Server errors that belong to a field are shown on it. */
const fieldErrorsOf = (error: AdminDataError | null): ProviderAccountErrors =>
  error?.code === "EMAIL_TAKEN" ? { email: error.message } : {};

const ProviderEditor = ({ provider }: { provider: AdminProvider | null }) => {
  const navigate = useNavigate();
  const createMutation = useCreateAdminProviderMutation();
  const updateMutation = useUpdateAdminProviderMutation();
  const mutation = provider ? updateMutation : createMutation;
  const [form, setForm] = useState<ProviderAccountForm>(() =>
    provider ? providerFormFromProvider(provider) : EMPTY_PROVIDER_FORM,
  );

  const serverFieldErrors = fieldErrorsOf(mutation.error);
  const serverError =
    mutation.error && Object.keys(serverFieldErrors).length === 0
      ? mutation.error.message
      : null;

  const handleSubmit = async () => {
    const payload = toSaveProviderPayload(form);
    try {
      if (provider) {
        await updateMutation.mutateAsync({ id: provider.profile.id, payload });
        navigate(providerPath(provider.profile.id), {
          state: adminNotice("The changes were saved."),
        });
      } else {
        const created = await createMutation.mutateAsync(payload);
        navigate(providerPath(created.profile.id), {
          replace: true,
          state: adminNotice(
            `${created.profile.name} ${created.profile.surname}’s account was created.`,
          ),
        });
      }
    } catch {
      // Shown from `mutation.error`.
    }
  };

  const fullName = provider
    ? `${provider.profile.name} ${provider.profile.surname}`
    : "";

  return (
    <Stack spacing={3} sx={{ maxWidth: 880 }}>
      <AdminPageHeader
        back={
          provider
            ? { to: providerPath(provider.profile.id), label: fullName }
            : { to: PROVIDERS_PATH, label: "Care providers" }
        }
        title={provider ? `Edit ${fullName}` : "New care provider"}
        subtitle={
          provider
            ? "Personal details, contact and verification. Services, documents and availability have their own pages."
            : "Opens a provider account, like registering in the provider app. Services and availability come next."
        }
      />
      <ProviderForm
        mode={provider ? "edit" : "create"}
        value={form}
        onChange={(next) => {
          setForm(next);
          // A server error about the email is answered by changing it.
          if (mutation.error && next.email !== form.email) mutation.reset();
        }}
        onSubmit={handleSubmit}
        onCancel={() =>
          navigate(
            provider ? providerPath(provider.profile.id) : PROVIDERS_PATH,
          )
        }
        submitting={mutation.isPending}
        error={serverError}
        serverFieldErrors={serverFieldErrors}
      />
    </Stack>
  );
};

/** `/care-providers/new` */
export const NewProviderPage = () => <ProviderEditor provider={null} />;

/** `/care-providers/:providerId/edit` */
export const EditProviderPage = () => {
  const { providerId = "" } = useParams();
  const query = useAdminProviderQuery(providerId);

  if (query.isLoading) return <ProviderLoading />;
  if (query.isError) {
    return <ProviderLoadError onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <ProviderNotFound />;
  // Keyed so a different account never inherits this one's form state.
  return <ProviderEditor key={query.data.profile.id} provider={query.data} />;
};
