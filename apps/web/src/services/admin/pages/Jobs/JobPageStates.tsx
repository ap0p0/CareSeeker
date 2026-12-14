import {
  RecordLoadError,
  RecordLoading,
  RecordNotFound,
} from "../../components/AdminRecordStates";
import { JOBS_PATH } from "./jobLinks";

/** While a job loads. */
export const JobLoading = () => <RecordLoading label="Loading the job" />;

/** The job does not exist (wrong link, or it was deleted). */
export const JobNotFound = () => (
  <RecordNotFound
    message="This job does not exist. The link may be wrong, or the job was deleted."
    backTo={JOBS_PATH}
    backLabel="Back to open jobs"
  />
);

/** Loading the job failed. */
export const JobLoadError = ({ onRetry }: { onRetry: () => void }) => (
  <RecordLoadError message="Could not load this job." onRetry={onRetry} />
);
