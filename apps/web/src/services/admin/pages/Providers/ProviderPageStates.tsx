import {
  RecordLoadError,
  RecordLoading,
  RecordNotFound,
} from "../../components/AdminRecordStates";
import { PROVIDERS_PATH } from "./providerLinks";

/** While a provider account loads. */
export const ProviderLoading = () => (
  <RecordLoading label="Loading the provider" />
);

/** The account does not exist (wrong link, or it was deleted). */
export const ProviderNotFound = () => (
  <RecordNotFound
    message="This provider does not exist. The link may be wrong, or the account was deleted."
    backTo={PROVIDERS_PATH}
    backLabel="Back to care providers"
  />
);

/** Loading the account failed. */
export const ProviderLoadError = ({ onRetry }: { onRetry: () => void }) => (
  <RecordLoadError message="Could not load this provider." onRetry={onRetry} />
);
