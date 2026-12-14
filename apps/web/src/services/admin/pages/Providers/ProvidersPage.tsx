import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import {
  Alert,
  Button,
  FormControl,
  InputLabel,
  LinearProgress,
  Link as MuiLink,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  localDay,
  providerMissingSteps,
  toProviderRow,
  useAdminProvidersQuery,
  type AdminProvider,
  type AdminProviderRow,
} from "../../../../queries/admin";
import AdminDataTable from "../../components/AdminDataTable";
import { adminNotice } from "../../components/adminNotice";
import {
  sortAdminRows,
  type AdminTableColumn,
  type SortOrder,
} from "../../components/adminTableHelpers";
import OverviewPageShell from "../../components/OverviewPageShell";
import { useUrlFilters } from "../../components/useUrlFilters";
import DeleteProviderDialog from "./DeleteProviderDialog";
import { VERIFICATION_META, VERIFICATION_ORDER } from "./providerDisplay";
import {
  NEW_PROVIDER_PATH,
  providerPath,
  PROVIDERS_PATH,
} from "./providerLinks";
import ProviderRowMenu from "./ProviderRowMenu";
import {
  exportProvidersCsv,
  filterProviderRows,
  FILTER_ALL,
  parseProviderFilters,
  withProviderFilters,
  type OnboardingFilter,
  type ProviderFilters,
  type VerificationFilter,
} from "./providersTable";
import ProviderVerificationChip from "./ProviderVerificationChip";

/**
 * Care providers: search, filter, sort and export them, open one, create a
 * new one, edit or delete from the row menu.
 */
const ProvidersPage = () => {
  const navigate = useNavigate();
  const {
    data: providers = [],
    isLoading,
    isError,
    refetch,
  } = useAdminProvidersQuery();
  const [filters, changeFilters] = useUrlFilters(
    parseProviderFilters,
    withProviderFilters,
  );
  const [orderBy, setOrderBy] = useState<keyof AdminProviderRow & string>(
    "joinedAt",
  );
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [deleting, setDeleting] = useState<AdminProvider | null>(null);

  const providersById = useMemo(
    () => new Map(providers.map((provider) => [provider.profile.id, provider])),
    [providers],
  );
  const rows = useMemo(() => providers.map(toProviderRow), [providers]);
  const onboardingCompleteIds = useMemo(
    () =>
      new Set(
        providers
          .filter((provider) => provider.onboarding.completedAt !== null)
          .map((provider) => provider.profile.id),
      ),
    [providers],
  );

  const columns = useMemo<AdminTableColumn<AdminProviderRow>[]>(
    () => [
      {
        id: "name",
        label: "Provider",
        sortable: true,
        render: (row) => (
          <Stack spacing={0.25} sx={{ minWidth: 0 }}>
            <MuiLink
              component={RouterLink}
              to={providerPath(row.id)}
              underline="hover"
              fontWeight={600}
            >
              {row.name}
            </MuiLink>
            <Typography variant="caption" color="text.secondary" noWrap>
              {row.email}
            </Typography>
          </Stack>
        ),
      },
      { id: "specialty", label: "Specialty", sortable: true },
      { id: "location", label: "Location", sortable: true },
      {
        id: "verificationStatus",
        label: "Verification",
        sortable: true,
        render: (row) => (
          <ProviderVerificationChip status={row.verificationStatus} />
        ),
      },
      {
        id: "completion",
        label: "Profile",
        sortable: true,
        width: 110,
        render: (row) => {
          const provider = providersById.get(row.id);
          const missing = provider ? providerMissingSteps(provider) : [];
          return (
            <Tooltip
              title={
                missing.length > 0
                  ? `Still missing: ${missing.join(", ")}`
                  : "Onboarding finished"
              }
            >
              <Stack spacing={0.25}>
                <Typography variant="caption">{row.completion}%</Typography>
                <LinearProgress
                  variant="determinate"
                  value={row.completion}
                  sx={{ height: 6, borderRadius: 999 }}
                />
              </Stack>
            </Tooltip>
          );
        },
      },
      {
        id: "activeJobs",
        label: "Jobs",
        sortable: true,
        align: "right",
        render: (row) =>
          row.totalJobs === 0 ? (
            <Typography variant="body2" color="text.secondary">
              None
            </Typography>
          ) : (
            <Typography variant="body2" noWrap>
              {row.activeJobs} active
              <Typography
                component="span"
                variant="body2"
                color="text.secondary"
              >
                {" "}
                / {row.totalJobs}
              </Typography>
            </Typography>
          ),
      },
      {
        id: "joinedAt",
        label: "Joined",
        sortable: true,
        render: (row) => localDay(row.joinedAt),
      },
      {
        id: "id",
        label: "",
        align: "right",
        width: 56,
        render: (row) => (
          <ProviderRowMenu
            providerId={row.id}
            providerName={row.name}
            onDelete={() => setDeleting(providersById.get(row.id) ?? null)}
          />
        ),
      },
    ],
    [providersById],
  );

  const filtered = useMemo(
    () => filterProviderRows(rows, filters, onboardingCompleteIds),
    [rows, filters, onboardingCompleteIds],
  );
  const sorted = useMemo(
    () => sortAdminRows(filtered, orderBy, order, columns),
    [filtered, orderBy, order, columns],
  );
  const paged = useMemo(
    () => sorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [sorted, page, rowsPerPage],
  );

  const updateFilters = (next: Partial<ProviderFilters>) => {
    changeFilters(next);
    setPage(0);
  };

  const onSort = (columnId: keyof AdminProviderRow & string) => {
    if (columnId === orderBy) {
      setOrder((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setOrderBy(columnId);
      setOrder("asc");
    }
    setPage(0);
  };

  const filtersActive =
    filters.search.trim() !== "" ||
    filters.verification !== FILTER_ALL ||
    filters.onboarding !== FILTER_ALL;

  return (
    <>
      <OverviewPageShell
        title="Care providers"
        actions={
          <Button
            component={RouterLink}
            to={NEW_PROVIDER_PATH}
            variant="contained"
            startIcon={<PersonAddAlt1OutlinedIcon />}
          >
            New provider
          </Button>
        }
        searchLabel="Search name, email, specialty…"
        searchValue={filters.search}
        onSearchChange={(search) => updateFilters({ search })}
        filterSlot={
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <FormControl size="small" sx={{ minWidth: 170 }}>
              <InputLabel id="provider-verification-filter">
                Verification
              </InputLabel>
              <Select
                labelId="provider-verification-filter"
                label="Verification"
                value={filters.verification}
                onChange={(event) =>
                  updateFilters({
                    verification: event.target.value as VerificationFilter,
                  })
                }
              >
                <MenuItem value={FILTER_ALL}>All</MenuItem>
                {VERIFICATION_ORDER.map((status) => (
                  <MenuItem key={status} value={status}>
                    {VERIFICATION_META[status].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel id="provider-onboarding-filter">
                Onboarding
              </InputLabel>
              <Select
                labelId="provider-onboarding-filter"
                label="Onboarding"
                value={filters.onboarding}
                onChange={(event) =>
                  updateFilters({
                    onboarding: event.target.value as OnboardingFilter,
                  })
                }
              >
                <MenuItem value={FILTER_ALL}>All</MenuItem>
                <MenuItem value="complete">Finished</MenuItem>
                <MenuItem value="incomplete">Unfinished</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        }
        onExportCsv={() =>
          exportProvidersCsv(
            sorted,
            `care-providers-${new Date().toISOString().slice(0, 10)}.csv`,
          )
        }
        exportDisabled={sorted.length === 0}
      >
        {isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => refetch()}>
                Retry
              </Button>
            }
          >
            Could not load the care providers.
          </Alert>
        ) : (
          <AdminDataTable<AdminProviderRow>
            columns={columns}
            rows={paged}
            orderBy={orderBy}
            order={order}
            onSort={onSort}
            page={page}
            rowsPerPage={rowsPerPage}
            totalFiltered={sorted.length}
            onPageChange={setPage}
            onRowsPerPageChange={(count) => {
              setRowsPerPage(count);
              setPage(0);
            }}
            loading={isLoading}
            getRowId={(row) => row.id}
            onRowClick={(row) => navigate(providerPath(row.id))}
            emptyMessage={
              filtersActive
                ? "No providers match your filters."
                : "There are no care providers yet."
            }
          />
        )}
      </OverviewPageShell>

      <DeleteProviderDialog
        provider={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(provider) => {
          setDeleting(null);
          navigate(PROVIDERS_PATH, {
            replace: true,
            state: adminNotice(
              `${provider.profile.name} ${provider.profile.surname}’s account was deleted.`,
            ),
          });
        }}
      />
    </>
  );
};

export default ProvidersPage;
