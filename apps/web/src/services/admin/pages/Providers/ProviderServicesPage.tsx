import { Alert, Paper, Stack } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  useAdminProviderQuery,
  useSaveAdminProviderServiceProfileMutation,
  type AdminProvider,
} from "../../../../queries/admin";
import ProviderServicesJobsStep from "../../../provider/pages/Register/steps/ProviderServicesJobsStep";
import {
  EMPTY_PROVIDER_SERVICES_JOBS,
  servicesJobsFormFromProfile,
  toServiceProfilePayload,
  type ProviderServicesJobsForm,
} from "../../../provider/pages/Register/types";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import { providerPath } from "./providerLinks";
import {
  ProviderLoadError,
  ProviderLoading,
  ProviderNotFound,
} from "./ProviderPageStates";

const ServicesEditor = ({ provider }: { provider: AdminProvider }) => {
  const navigate = useNavigate();
  const saveMutation = useSaveAdminProviderServiceProfileMutation();
  const [form, setForm] = useState<ProviderServicesJobsForm>(() =>
    provider.serviceProfile
      ? servicesJobsFormFromProfile(provider.serviceProfile)
      : EMPTY_PROVIDER_SERVICES_JOBS,
  );
  const isNew = provider.serviceProfile === null;
  const fullName = `${provider.profile.name} ${provider.profile.surname}`;

  const handleSubmit = async () => {
    try {
      await saveMutation.mutateAsync({
        id: provider.profile.id,
        payload: toServiceProfilePayload(form),
      });
      navigate(providerPath(provider.profile.id), {
        state: adminNotice(
          isNew
            ? "The services were added."
            : "The services and job interests were saved.",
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
        title={`Services & job interests of ${provider.profile.name}`}
        subtitle="What they offer, their experience, qualifications, languages and the work they are looking for — the same questions as in the provider app."
      />
      {isNew ? (
        <Alert severity="info">
          Onboarding step 2. Together with the availability it finishes the
          onboarding; verifying the account stays with an admin.
        </Alert>
      ) : null}
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 2 }}>
        <ProviderServicesJobsStep
          value={form}
          onChange={setForm}
          onSubmit={handleSubmit}
          submitting={saveMutation.isPending}
          submitLabel={isNew ? "Add services" : "Save services"}
          error={saveMutation.error?.message ?? null}
        />
      </Paper>
    </Stack>
  );
};

/** `/care-providers/:providerId/services` */
const ProviderServicesPage = () => {
  const { providerId = "" } = useParams();
  const query = useAdminProviderQuery(providerId);

  if (query.isLoading) return <ProviderLoading />;
  if (query.isError) {
    return <ProviderLoadError onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <ProviderNotFound />;
  return <ServicesEditor key={query.data.profile.id} provider={query.data} />;
};

export default ProviderServicesPage;
