import { Alert, Paper, Stack } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  useAdminProviderQuery,
  useSaveAdminProviderWorkPreferencesMutation,
  type AdminProvider,
} from "../../../../queries/admin";
import ProviderWorkPreferencesStep from "../../../provider/pages/Register/steps/ProviderWorkPreferencesStep";
import {
  EMPTY_PROVIDER_WORK_PREFERENCES,
  toWorkPreferencesPayload,
  workPreferencesFormFromSaved,
  type ProviderWorkPreferencesForm,
} from "../../../provider/pages/Register/types";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import { providerPath } from "./providerLinks";
import {
  ProviderLoadError,
  ProviderLoading,
  ProviderNotFound,
} from "./ProviderPageStates";

const AvailabilityEditor = ({ provider }: { provider: AdminProvider }) => {
  const navigate = useNavigate();
  const saveMutation = useSaveAdminProviderWorkPreferencesMutation();
  const [form, setForm] = useState<ProviderWorkPreferencesForm>(() =>
    provider.workPreferences
      ? workPreferencesFormFromSaved(provider.workPreferences)
      : EMPTY_PROVIDER_WORK_PREFERENCES,
  );
  const isNew = provider.workPreferences === null;
  const fullName = `${provider.profile.name} ${provider.profile.surname}`;

  const handleSubmit = async () => {
    try {
      await saveMutation.mutateAsync({
        id: provider.profile.id,
        payload: toWorkPreferencesPayload(form),
      });
      navigate(providerPath(provider.profile.id), {
        state: adminNotice(
          isNew
            ? "The availability was added."
            : "The availability and work preferences were saved.",
        ),
      });
    } catch {
      // Shown from `saveMutation.error`.
    }
  };

  return (
    <Stack spacing={3} sx={{ maxWidth: 880 }}>
      <AdminPageHeader
        back={{ to: providerPath(provider.profile.id), label: fullName }}
        title={`Availability & work preferences of ${provider.profile.name}`}
        subtitle="Working days, job types, travel, hours and rates — the same questions as in the provider app."
      />
      {isNew ? (
        <Alert severity="info">
          Onboarding step 4. Together with the services it finishes the
          onboarding; verifying the account stays with an admin.
        </Alert>
      ) : null}
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 2 }}>
        <ProviderWorkPreferencesStep
          value={form}
          onChange={setForm}
          onSubmit={handleSubmit}
          submitting={saveMutation.isPending}
          submitLabel={isNew ? "Add availability" : "Save availability"}
          error={saveMutation.error?.message ?? null}
        />
      </Paper>
    </Stack>
  );
};

/** `/care-providers/:providerId/availability` */
const ProviderAvailabilityPage = () => {
  const { providerId = "" } = useParams();
  const query = useAdminProviderQuery(providerId);

  if (query.isLoading) return <ProviderLoading />;
  if (query.isError) {
    return <ProviderLoadError onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <ProviderNotFound />;
  return (
    <AvailabilityEditor key={query.data.profile.id} provider={query.data} />
  );
};

export default ProviderAvailabilityPage;
