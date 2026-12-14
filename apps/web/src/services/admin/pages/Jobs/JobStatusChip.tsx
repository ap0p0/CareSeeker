import { Chip, Tooltip } from "@mui/material";
import type { JobPostStatus } from "../../../../queries/client";
import { JOB_STATUS_META } from "./jobDisplay";

/** The job status as a chip, with what it means on hover. */
const JobStatusChip = ({ status }: { status: JobPostStatus }) => {
  const meta = JOB_STATUS_META[status];
  return (
    <Tooltip title={meta.hint}>
      <Chip
        size="small"
        label={meta.label}
        color={meta.color}
        variant="outlined"
      />
    </Tooltip>
  );
};

export default JobStatusChip;
