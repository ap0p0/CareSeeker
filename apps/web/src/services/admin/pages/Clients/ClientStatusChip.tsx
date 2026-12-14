import { Chip, Tooltip } from "@mui/material";
import type { SeekerAccountStatus } from "../../../../queries/admin";
import { CLIENT_STATUS_META } from "./clientDisplay";

/** The account status as a chip, with what it means on hover. */
const ClientStatusChip = ({ status }: { status: SeekerAccountStatus }) => {
  const meta = CLIENT_STATUS_META[status];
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

export default ClientStatusChip;
