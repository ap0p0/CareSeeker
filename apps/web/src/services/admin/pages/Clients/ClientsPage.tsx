import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import {
  Alert,
  Button,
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
  toClientRow,
  useAdminSeekersQuery,
  type AdminClientRow,
  type AdminSeeker,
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
import {
  ACCOUNT_TYPE_LABELS,
  CLIENT_STATUS_META,
  CLIENT_STATUS_ORDER,
} from "./clientDisplay";
import { clientPath, CLIENTS_PATH, NEW_CLIENT_PATH } from "./clientLinks";
import ClientRowMenu from "./ClientRowMenu";
import {
  exportClientsCsv,
  filterClientRows,
  FILTER_ALL,
  parseClientFilters,
  withClientFilters,
  type ClientAccountFilter,
  type ClientFilters,
  type ClientStatusFilter,
} from "./clientsTable";
import ClientStatusChip from "./ClientStatusChip";
import DeleteClientDialog from "./DeleteClientDialog";

/**
 * Clients (care seeker accounts): search, filter, sort and export them,
 * open one, create a new one, edit or delete from the row menu.
 */
const ClientsPage = () => {
  const navigate = useNavigate();
  const {
    data: seekers = [],
    isLoading,
    isError,
    refetch,
  } = useAdminSeekersQuery();
  const [filters, changeFilters] = useUrlFilters(
    parseClientFilters,
    withClientFilters,
  );
  const [orderBy, setOrderBy] = useState<keyof AdminClientRow & string>(
    "joinedAt",
  );
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [deleting, setDeleting] = useState<AdminSeeker | null>(null);

  const seekersById = useMemo(
    () => new Map(seekers.map((seeker) => [seeker.id, seeker])),
    [seekers],
  );
  const rows = useMemo(() => seekers.map(toClientRow), [seekers]);

  const columns = useMemo<AdminTableColumn<AdminClientRow>[]>(
    () => [
      {
        id: "name",
        label: "Client",
        sortable: true,
        render: (row) => (
          <Stack spacing={0.25} sx={{ minWidth: 0 }}>
            <MuiLink
              component={RouterLink}
              to={clientPath(row.id)}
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
      { id: "account", label: "Account", sortable: true },
      { id: "location", label: "Location", sortable: true },
      {
        id: "status",
        label: "Status",
        sortable: true,
        render: (row) => <ClientStatusChip status={row.status} />,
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
          <ClientRowMenu
            clientId={row.id}
            clientName={row.name}
            onDelete={() => setDeleting(seekersById.get(row.id) ?? null)}
          />
        ),
      },
    ],
    [seekersById],
  );

  const filtered = useMemo(
    () => filterClientRows(rows, filters),
    [rows, filters],
  );
  const sorted = useMemo(
    () => sortAdminRows(filtered, orderBy, order, columns),
    [filtered, orderBy, order, columns],
  );
  const paged = useMemo(
    () => sorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [sorted, page, rowsPerPage],
  );

  const updateFilters = (next: Partial<ClientFilters>) => {
    changeFilters(next);
    setPage(0);
  };

  const onSort = (columnId: keyof AdminClientRow & string) => {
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
    filters.status !== FILTER_ALL ||
    filters.account !== FILTER_ALL;

  return (
    <>
      <OverviewPageShell
        title="Clients"
        actions={
          <Button
            component={RouterLink}
            to={NEW_CLIENT_PATH}
            variant="contained"
            startIcon={<PersonAddAlt1OutlinedIcon />}
          >
            New client
          </Button>
        }
        searchLabel="Search name, email, location…"
        searchValue={filters.search}
        onSearchChange={(search) => updateFilters({ search })}
        filterSlot={
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel id="client-status-filter">Status</InputLabel>
              <Select
                labelId="client-status-filter"
                label="Status"
                value={filters.status}
                onChange={(event) =>
                  updateFilters({
                    status: event.target.value as ClientStatusFilter,
                  })
                }
              >
                <MenuItem value={FILTER_ALL}>All statuses</MenuItem>
                {CLIENT_STATUS_ORDER.map((status) => (
                  <MenuItem key={status} value={status}>
                    {CLIENT_STATUS_META[status].label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel id="client-account-filter">Account</InputLabel>
              <Select
                labelId="client-account-filter"
                label="Account"
                value={filters.account}
                onChange={(event) =>
                  updateFilters({
                    account: event.target.value as ClientAccountFilter,
                  })
                }
              >
                <MenuItem value={FILTER_ALL}>All accounts</MenuItem>
                <MenuItem value="self">{ACCOUNT_TYPE_LABELS.self}</MenuItem>
                <MenuItem value="other">{ACCOUNT_TYPE_LABELS.other}</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        }
        onExportCsv={() =>
          exportClientsCsv(
            sorted,
            `clients-${new Date().toISOString().slice(0, 10)}.csv`,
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
            Could not load the clients.
          </Alert>
        ) : (
          <AdminDataTable<AdminClientRow>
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
            onRowClick={(row) => navigate(clientPath(row.id))}
            emptyMessage={
              filtersActive
                ? "No clients match your filters."
                : "There are no clients yet."
            }
          />
        )}
      </OverviewPageShell>

      <DeleteClientDialog
        seeker={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(seeker) => {
          setDeleting(null);
          navigate(CLIENTS_PATH, {
            replace: true,
            state: adminNotice(
              `${seeker.name} ${seeker.surname}’s account was deleted.`,
            ),
          });
        }}
      />
    </>
  );
};

export default ClientsPage;
