import { Alert, Box, Button, Paper, Stack } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  canEditCareNeeds,
  useAdminSeekerQuery,
  useSaveAdminSeekerCarePreferencesMutation,
  type AdminSeeker,
} from "../../../../queries/admin";
import {
  carePreferencesFormFromSaved,
  suggestCarePreferences,
  toCarePreferencesPayload,
  type CarePreferencesForm,
} from "../../../client/pages/Register/carePreferencesForm";
import CareNeedsStep from "../../../client/pages/Register/steps/CareNeedsStep";
import { careRecipientFormFromSaved } from "../../../client/pages/Register/types";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import { clientPath, editClientPath } from "./clientLinks";
import {
  ClientLoadError,
  ClientLoading,
  ClientNotFound,
} from "./ClientPageStates";

/** The form: saved care needs, or suggestions from the care recipient. */
const initialForm = (seeker: AdminSeeker): CarePreferencesForm => {
  const { carePreferences, careRecipient } = seeker.onboarding;
  if (carePreferences) return carePreferencesFormFromSaved(carePreferences);
  return suggestCarePreferences(careRecipientFormFromSaved(careRecipient!));
};

const CareNeedsEditor = ({ seeker }: { seeker: AdminSeeker }) => {
  const navigate = useNavigate();
  const saveMutation = useSaveAdminSeekerCarePreferencesMutation();
  const [form, setForm] = useState(() => initialForm(seeker));
  const recipient = seeker.onboarding.careRecipient!;
  const isNew = seeker.onboarding.carePreferences === null;

  const handleSubmit = async () => {
    try {
      await saveMutation.mutateAsync({
        id: seeker.id,
        payload: toCarePreferencesPayload(form),
      });
      navigate(clientPath(seeker.id), {
        state: adminNotice(
          isNew ? "The care needs were added." : "The care needs were saved.",
        ),
      });
    } catch {
      // Shown from `saveMutation.error`.
    }
  };

  return (
    <Stack spacing={3} sx={{ maxWidth: 880 }}>
      <AdminPageHeader
        back={{
          to: clientPath(seeker.id),
          label: `${seeker.name} ${seeker.surname}`,
        }}
        title={`Care needs of ${recipient.name} ${recipient.surname}`}
        subtitle="What they need help with, when, the budget and caregiver preferences — the same questions as in the client app."
      />
      {isNew ? (
        <Alert severity="info">
          A few answers are suggested from {recipient.name}’s details (mobility,
          language). Saving finishes the registration; the client still has to
          confirm it before they can post jobs.
        </Alert>
      ) : null}
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 2 }}>
        <CareNeedsStep
          value={form}
          onChange={setForm}
          onSubmit={handleSubmit}
          submitting={saveMutation.isPending}
          error={saveMutation.error?.message ?? null}
          submitLabel={isNew ? "Add care needs" : "Save care needs"}
          recipientName={recipient.name}
        />
      </Paper>
    </Stack>
  );
};

/** `/clients/:clientId/care-needs` */
const ClientCareNeedsPage = () => {
  const { clientId = "" } = useParams();
  const query = useAdminSeekerQuery(clientId);

  if (query.isLoading) return <ClientLoading />;
  if (query.isError) return <ClientLoadError onRetry={() => query.refetch()} />;
  if (!query.data) return <ClientNotFound />;

  const seeker = query.data;
  if (!canEditCareNeeds(seeker)) {
    return (
      <Stack spacing={2} sx={{ maxWidth: 560 }}>
        <Alert severity="info">
          {seeker.onboarding.careFor === "self"
            ? "Care needs are collected for accounts opened on behalf of someone else."
            : "Add the person who needs care first; their care needs come next."}
        </Alert>
        <Box>
          <Button
            component={RouterLink}
            to={
              seeker.onboarding.careFor === "self"
                ? clientPath(seeker.id)
                : editClientPath(seeker.id)
            }
            variant="outlined"
          >
            {seeker.onboarding.careFor === "self"
              ? "Back to the client"
              : "Add the person who needs care"}
          </Button>
        </Box>
      </Stack>
    );
  }

  return <CareNeedsEditor key={seeker.id} seeker={seeker} />;
};

export default ClientCareNeedsPage;
