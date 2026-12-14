import { Chip, Tooltip } from "@mui/material";
import type { ProviderVerificationStatus } from "../../../../queries/admin";
import { VERIFICATION_META } from "./providerDisplay";

/** The verification status as a chip, with what it means on hover. */
const ProviderVerificationChip = ({
  status,
}: {
  status: ProviderVerificationStatus;
}) => {
  const meta = VERIFICATION_META[status];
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

export default ProviderVerificationChip;
