import {
  RecordLoadError,
  RecordLoading,
  RecordNotFound,
} from "../../components/AdminRecordStates";
import { CLIENTS_PATH } from "./clientLinks";

/** While a client account loads. */
export const ClientLoading = () => <RecordLoading label="Loading the client" />;

/** The account does not exist (wrong link, or it was deleted). */
export const ClientNotFound = () => (
  <RecordNotFound
    message="This client does not exist. The link may be wrong, or the account was deleted."
    backTo={CLIENTS_PATH}
    backLabel="Back to clients"
  />
);

/** Loading the account failed. */
export const ClientLoadError = ({ onRetry }: { onRetry: () => void }) => (
  <RecordLoadError message="Could not load this client." onRetry={onRetry} />
);
