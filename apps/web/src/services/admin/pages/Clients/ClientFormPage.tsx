import { Stack } from "@mui/material";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  useAdminSeekerQuery,
  useCreateAdminSeekerMutation,
  useUpdateAdminSeekerMutation,
  type AdminDataError,
  type AdminSeeker,
} from "../../../../queries/admin";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import ClientForm from "./ClientForm";
import {
  clientFormFromSeeker,
  EMPTY_CLIENT_FORM,
  toSaveSeekerPayload,
  type ClientAccountErrors,
  type ClientAccountForm,
} from "./clientFormModel";
import { clientPath, CLIENTS_PATH } from "./clientLinks";
import {
  ClientLoadError,
  ClientLoading,
  ClientNotFound,
} from "./ClientPageStates";

/** Server errors that belong to a field are shown on it. */
const fieldErrorsOf = (error: AdminDataError | null): ClientAccountErrors =>
  error?.code === "EMAIL_TAKEN" ? { email: error.message } : {};

type EditorProps = {
  /** Edit mode: the saved account. */
  seeker: AdminSeeker | null;
};

const ClientEditor = ({ seeker }: EditorProps) => {
  const navigate = useNavigate();
  const createMutation = useCreateAdminSeekerMutation();
  const updateMutation = useUpdateAdminSeekerMutation();
  const mutation = seeker ? updateMutation : createMutation;
  const [form, setForm] = useState<ClientAccountForm>(() =>
    seeker ? clientFormFromSeeker(seeker) : EMPTY_CLIENT_FORM,
  );

  const serverFieldErrors = fieldErrorsOf(mutation.error);
  const serverError =
    mutation.error && Object.keys(serverFieldErrors).length === 0
      ? mutation.error.message
      : null;

  const handleSubmit = async () => {
    const payload = toSaveSeekerPayload(form);
    try {
      if (seeker) {
        await updateMutation.mutateAsync({ id: seeker.id, payload });
        navigate(clientPath(seeker.id), {
          state: adminNotice("The changes were saved."),
        });
      } else {
        const created = await createMutation.mutateAsync(payload);
        navigate(clientPath(created.id), {
          replace: true,
          state: adminNotice(
            `${created.name} ${created.surname}’s account was created.`,
          ),
        });
      }
    } catch {
      // Shown from `mutation.error`.
    }
  };

  const fullName = seeker ? `${seeker.name} ${seeker.surname}` : "";

  return (
    <Stack spacing={3} sx={{ maxWidth: 880 }}>
      <AdminPageHeader
        back={
          seeker
            ? { to: clientPath(seeker.id), label: fullName }
            : { to: CLIENTS_PATH, label: "Clients" }
        }
        title={seeker ? `Edit ${fullName}` : "New client"}
        subtitle={
          !seeker
            ? "Opens a client account, like registering in the client app."
            : seeker.onboarding.careFor === "self"
              ? "The account holder and where they live."
              : "The account holder, their relationship and the person who needs care. Care needs have their own page."
        }
      />
      <ClientForm
        mode={seeker ? "edit" : "create"}
        value={form}
        onChange={(next) => {
          setForm(next);
          // A server error about the email is answered by changing it.
          if (mutation.error && next.email !== form.email) mutation.reset();
        }}
        onSubmit={handleSubmit}
        onCancel={() => navigate(seeker ? clientPath(seeker.id) : CLIENTS_PATH)}
        submitting={mutation.isPending}
        error={serverError}
        serverFieldErrors={serverFieldErrors}
        recipientLocked={Boolean(seeker?.onboarding.careRecipient)}
      />
    </Stack>
  );
};

/** `/clients/new` */
export const NewClientPage = () => <ClientEditor seeker={null} />;

/** `/clients/:clientId/edit` */
export const EditClientPage = () => {
  const { clientId = "" } = useParams();
  const query = useAdminSeekerQuery(clientId);

  if (query.isLoading) return <ClientLoading />;
  if (query.isError) return <ClientLoadError onRetry={() => query.refetch()} />;
  if (!query.data) return <ClientNotFound />;
  // Keyed so a different account never inherits this one's form state.
  return <ClientEditor key={query.data.id} seeker={query.data} />;
};
