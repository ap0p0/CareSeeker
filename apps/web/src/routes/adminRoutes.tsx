import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Route,
} from "react-router-dom";
import { ADMIN_ROUTE_PATHS, AdminRoute } from "./enums";
import { RequireAdmin } from "../services/admin/auth";
import AdminLayout from "../services/admin/layout/AdminLayout";
import AdminLoginPage from "../services/admin/pages/AdminLogin/AdminLogin";
import AdminNotFound from "../services/admin/pages/NotFound";
import DashboardPage from "../services/admin/pages/Dashboard/Dashboard";
import ClientsPage from "../services/admin/pages/Clients/ClientsPage";
import ClientDetailsPage from "../services/admin/pages/Clients/ClientDetailsPage";
import ClientCareNeedsPage from "../services/admin/pages/Clients/ClientCareNeedsPage";
import {
  EditClientPage,
  NewClientPage,
} from "../services/admin/pages/Clients/ClientFormPage";
import ProvidersPage from "../services/admin/pages/Providers/ProvidersPage";
import ProviderDetailsPage from "../services/admin/pages/Providers/ProviderDetailsPage";
import ProviderServicesPage from "../services/admin/pages/Providers/ProviderServicesPage";
import ProviderAvailabilityPage from "../services/admin/pages/Providers/ProviderAvailabilityPage";
import {
  EditProviderPage,
  NewProviderPage,
} from "../services/admin/pages/Providers/ProviderFormPage";
import JobsPage from "../services/admin/pages/Jobs/JobsPage";
import JobDetailsPage from "../services/admin/pages/Jobs/JobDetailsPage";
import {
  EditJobPage,
  NewJobPage,
} from "../services/admin/pages/Jobs/JobFormPage";
import PaymentsHistoryPage from "../services/admin/pages/PaymentsHistory/PaymentsHistory";
import ReportsPage from "../services/admin/pages/Reports/Reports";

export const adminRouter = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="login" element={<AdminLoginPage />} />
      <Route element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route
            index
            element={
              <Navigate to={ADMIN_ROUTE_PATHS[AdminRoute.Dashboard]} replace />
            }
          />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="clients">
            <Route index element={<ClientsPage />} />
            <Route path="new" element={<NewClientPage />} />
            <Route path=":clientId" element={<ClientDetailsPage />} />
            <Route path=":clientId/edit" element={<EditClientPage />} />
            <Route
              path=":clientId/care-needs"
              element={<ClientCareNeedsPage />}
            />
          </Route>
          <Route
            path="careseekers"
            element={
              <Navigate to={ADMIN_ROUTE_PATHS[AdminRoute.Clients]} replace />
            }
          />
          <Route path="care-providers">
            <Route index element={<ProvidersPage />} />
            <Route path="new" element={<NewProviderPage />} />
            <Route path=":providerId" element={<ProviderDetailsPage />} />
            <Route path=":providerId/edit" element={<EditProviderPage />} />
            <Route
              path=":providerId/services"
              element={<ProviderServicesPage />}
            />
            <Route
              path=":providerId/availability"
              element={<ProviderAvailabilityPage />}
            />
          </Route>
          <Route path="open-jobs">
            <Route index element={<JobsPage />} />
            <Route path="new" element={<NewJobPage />} />
            <Route path=":jobId" element={<JobDetailsPage />} />
            <Route path=":jobId/edit" element={<EditJobPage />} />
          </Route>
          <Route
            path="jobs"
            element={
              <Navigate to={ADMIN_ROUTE_PATHS[AdminRoute.OpenJobs]} replace />
            }
          />
          <Route path="payments-history" element={<PaymentsHistoryPage />} />
          <Route
            path="payments"
            element={
              <Navigate
                to={ADMIN_ROUTE_PATHS[AdminRoute.PaymentsHistory]}
                replace
              />
            }
          />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
      </Route>
    </>,
  ),
);
