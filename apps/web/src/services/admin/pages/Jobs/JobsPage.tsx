import AddIcon from "@mui/icons-material/Add";
import {
  Alert,
  Button,
  Chip,
  FormControl,
  InputLabel,
  Link as MuiLink,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  localDay,
  useAdminJobsQuery,
  type AdminJobRow,
} from "../../../../queries/admin";
import AdminDataTable from "../../components/AdminDataTable";
import {
  sortAdminRows,
  type AdminTableColumn,
  type SortOrder,
} from "../../components/adminTableHelpers";
import OverviewPageShell from "../../components/OverviewPageShell";
import { useUrlFilters } from "../../components/useUrlFilters";
import { clientPath } from "../Clients/clientLinks";
import { providerPath } from "../Providers/providerLinks";
import { JOB_STATUS_META, JOB_STATUS_ORDER } from "./jobDisplay";
import { jobPath, newJobPath } from "./jobLinks";
import JobRowMenu from "./JobRowMenu";
import {
  exportJobsCsv,
  filterJobRows,
  parseJobFilters,
  toJobRow,
  withJobFilters,
  type JobAttentionFilter,
  type JobFilters,
  type JobStatusFilter,
} from "./jobsTable";
import JobStatusChip from "./JobStatusChip";
import { useJobActions } from "./useJobActions";

/**
 * Jobs: the running ones by default ("open jobs"), every status on demand.
 * Search, filter (status, what needs an admin), sort and export; open a
 * job, post one for a client, or act on it from the row menu.
 */
const JobsPage = () => {
  const navigate = useNavigate();
  const { data: jobs = [], isLoading, isError, refetch } = useAdminJobsQuery();
  const actions = useJobActions();
  const [filters, changeFilters] = useUrlFilters(
    parseJobFilters,
    withJobFilters,
  );
  const [orderBy, setOrderBy] = useState<keyof AdminJobRow & string>(
    "postedAt",
  );
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const jobsById = useMemo(
    () => new Map(jobs.map((job) => [job.jobId, job])),
    [jobs],
  );
  const rows = useMemo(() => jobs.map(toJobRow), [jobs]);
  const waitingRequests = rows.filter((row) => row.closureRequested).length;

  const columns = useMemo<AdminTableColumn<AdminJobRow>[]>(
    () => [
      {
        id: "title",
        label: "Job",
        sortable: true,
        render: (row) => (
          <Stack spacing={0.25} sx={{ minWidth: 240, maxWidth: 340 }}>
            <MuiLink
              component={RouterLink}
              to={jobPath(row.id)}
              underline="hover"
              fontWeight={600}
            >
              {row.title}
            </MuiLink>
            <Typography variant="caption" color="text.secondary">
              {row.schedule}
            </Typography>
          </Stack>
        ),
      },
      {
        id: "client",
        label: "Client",
        sortable: true,
        render: (row) => (
          <MuiLink
            component={RouterLink}
            to={clientPath(row.clientId)}
            underline="hover"
            color="inherit"
          >
            {row.client}
          </MuiLink>
        ),
      },
      { id: "location", label: "Location", sortable: true },
      {
        id: "status",
        label: "Status",
        sortable: true,
        render: (row) => (
          <Stack spacing={0.5} alignItems="flex-start">
            <JobStatusChip status={row.status} />
            {row.closureRequested ? (
              <Chip size="small" color="warning" label="Closure requested" />
            ) : null}
            {row.paymentOverdue ? (
              <Chip size="small" color="error" label="Payment overdue" />
            ) : null}
          </Stack>
        ),
      },
      {
        id: "caregiver",
        label: "Caregiver",
        sortable: true,
        render: (row) =>
          row.caregiver && row.caregiverId ? (
            <MuiLink
              component={RouterLink}
              to={providerPath(row.caregiverId)}
              underline="hover"
              color="inherit"
            >
              {row.caregiver}
              {row.status === "offer_sent" ? " (offer)" : ""}
            </MuiLink>
          ) : (
            <Typography variant="body2" color="text.secondary">
              —
            </Typography>
          ),
      },
      { id: "budget", label: "Budget", sortable: true },
      {
        id: "postedAt",
        label: "Posted",
        sortable: true,
        render: (row) => localDay(row.postedAt),
      },
      {
        id: "id",
        label: "",
        align: "right",
        width: 56,
        render: (row) => {
          const job = jobsById.get(row.id);
          return job ? (
            <JobRowMenu
              job={job}
              onAction={(action) => actions.run(action, job)}
            />
          ) : null;
        },
      },
    ],
    [jobsById, actions],
  );

  const filtered = useMemo(() => filterJobRows(rows, filters), [rows, filters]);
  const sorted = useMemo(
    () => sortAdminRows(filtered, orderBy, order, columns),
    [filtered, orderBy, order, columns],
  );
  const paged = useMemo(
    () => sorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [sorted, page, rowsPerPage],
  );

  const updateFilters = (next: Partial<JobFilters>) => {
    changeFilters(next);
    setPage(0);
  };

  const onSort = (columnId: keyof AdminJobRow & string) => {
    if (columnId === orderBy) {
      setOrder((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setOrderBy(columnId);
      setOrder("asc");
    }
    setPage(0);
  };

  return (
    <>
      <OverviewPageShell
        title="Open jobs"
        actions={
          <Button
            component={RouterLink}
            to={newJobPath()}
            variant="contained"
            startIcon={<AddIcon />}
          >
            New job
          </Button>
        }
        searchLabel="Search title, client, caregiver…"
        searchValue={filters.search}
        onSearchChange={(search) => updateFilters({ search })}
        filterSlot={
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <FormControl size="small" sx={{ minWidth: 170 }}>
              <InputLabel id="job-status-filter">Status</InputLabel>
              <Select
                labelId="job-status-filter"
                label="Status"
                value={filters.status}
                onChange={(event) =>
                  updateFilters({
                    status: event.target.value as JobStatusFilter,
                  })
                }
              >
                <MenuItem value="active">Running (not finished)</MenuItem>
                <MenuItem value="all">All statuses</MenuItem>
                {JOB_STATUS_ORDER.map((status) => (
                  <MenuItem key={status} value={status}>
                    {JOB_STATUS_META[status].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 190 }}>
              <InputLabel id="job-attention-filter">Needs attention</InputLabel>
              <Select
                labelId="job-attention-filter"
                label="Needs attention"
                value={filters.attention}
                onChange={(event) =>
                  updateFilters({
                    attention: event.target.value as JobAttentionFilter,
                  })
                }
              >
                <MenuItem value="all">Everything</MenuItem>
                <MenuItem value="closure_requested">Closure requested</MenuItem>
                <MenuItem value="payment_overdue">Payment overdue</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        }
        onExportCsv={() =>
          exportJobsCsv(
            sorted,
            `jobs-${new Date().toISOString().slice(0, 10)}.csv`,
          )
        }
        exportDisabled={sorted.length === 0}
      >
        <Stack spacing={2}>
          {waitingRequests > 0 && filters.attention !== "closure_requested" ? (
            <Alert
              severity="warning"
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={() =>
                    updateFilters({
                      status: "active",
                      attention: "closure_requested",
                    })
                  }
                >
                  Show
                </Button>
              }
            >
              {waitingRequests === 1
                ? "1 client is waiting for an admin to decide on closing their job."
                : `${waitingRequests} clients are waiting for an admin to decide on closing their jobs.`}
            </Alert>
          ) : null}
          {actions.error ? (
            <Alert severity="error" onClose={actions.clearError}>
              {actions.error}
            </Alert>
          ) : null}
          {isError ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => refetch()}>
                  Retry
                </Button>
              }
            >
              Could not load the jobs.
            </Alert>
          ) : (
            <AdminDataTable<AdminJobRow>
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
              onRowClick={(row) => navigate(jobPath(row.id))}
              emptyMessage="No jobs match your filters."
            />
          )}
        </Stack>
      </OverviewPageShell>
      {actions.dialog}
    </>
  );
};

export default JobsPage;
