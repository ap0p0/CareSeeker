import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  adminClosePolicy,
  canAdminPauseJob,
  canAdminResumeJob,
  canEditJobRequirements,
  canEditJobText,
  useResumeAdminJobMutation,
  type AdminJob,
} from "../../../../queries/admin";
import { adminNotice } from "../../components/adminNotice";
import JobActionDialog, { type JobDialogAction } from "./JobActionDialogs";
import { editJobPath, JOBS_PATH } from "./jobLinks";

export type JobAction = "edit" | "resume" | JobDialogAction;

/** The actions an admin can take on a job now (`adminJobPolicies`). */
export const availableJobActions = (
  job: AdminJob,
): { action: JobAction; label: string }[] => {
  const closePolicy = adminClosePolicy(job);
  return [
    canEditJobText(job)
      ? {
          action: "edit" as const,
          label: canEditJobRequirements(job) ? "Edit" : "Edit text",
        }
      : null,
    canAdminPauseJob(job) ? { action: "pause" as const, label: "Pause" } : null,
    canAdminResumeJob(job)
      ? { action: "resume" as const, label: "Resume" }
      : null,
    closePolicy === "decide_request"
      ? { action: "decide" as const, label: "Review closure request" }
      : closePolicy === "close"
        ? { action: "close" as const, label: "Close" }
        : null,
    { action: "delete" as const, label: "Delete" },
  ].filter((item): item is { action: JobAction; label: string } =>
    Boolean(item),
  );
};

/**
 * Runs job actions for a page: edit opens the edit page, resume happens at
 * once, the others ask in a dialog. Confirmations show in the admin
 * snackbar; deleting a job from its own page goes back to the list.
 */
export const useJobActions = ({
  leaveOnDelete = false,
}: { leaveOnDelete?: boolean } = {}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const resumeMutation = useResumeAdminJobMutation();
  const [pending, setPending] = useState<{
    job: AdminJob;
    action: JobDialogAction;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const notify = (message: string) =>
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: adminNotice(message),
    });

  const run = async (action: JobAction, job: AdminJob) => {
    setError(null);
    if (action === "edit") {
      navigate(editJobPath(job.jobId));
      return;
    }
    if (action === "resume") {
      try {
        await resumeMutation.mutateAsync(job.jobId);
        notify(`“${job.title}” is open again.`);
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : "Could not resume it.",
        );
      }
      return;
    }
    setPending({ job, action });
  };

  const dialog = pending ? (
    <JobActionDialog
      key={`${pending.action}-${pending.job.jobId}`}
      job={pending.job}
      action={pending.action}
      onClose={() => setPending(null)}
      onDone={(message, { deleted }) => {
        setPending(null);
        if (deleted && leaveOnDelete) {
          navigate(JOBS_PATH, { replace: true, state: adminNotice(message) });
        } else {
          notify(message);
        }
      }}
    />
  ) : null;

  return {
    run: (action: JobAction, job: AdminJob) => void run(action, job),
    dialog,
    busy: resumeMutation.isPending,
    /** A failed resume (the dialogs show their own errors). */
    error,
    clearError: () => setError(null),
  };
};
