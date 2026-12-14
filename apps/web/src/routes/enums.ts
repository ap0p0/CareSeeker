/**
 * Route enums for Careseeker application
 * Organized by: base app, admin, care seeker, care provider
 */

// ─── Base App Routes (careseeker.com/...) ────────────────────────────────────

export enum BaseRoute {
  Home = "home",
  AboutUs = "aboutUs",
  GetCare = "getCare",
  GiveCare = "giveCare",
  Pricing = "pricing",
  Login = "login",
  Register = "register",
}

export const BASE_ROUTE_PATHS: Record<BaseRoute, string> = {
  [BaseRoute.Home]: "/",
  [BaseRoute.AboutUs]: "/about",
  [BaseRoute.GetCare]: "/get-care",
  [BaseRoute.GiveCare]: "/give-care",
  [BaseRoute.Pricing]: "/pricing",
  [BaseRoute.Login]: "/login",
  [BaseRoute.Register]: "/register",
};

// ─── Admin Routes (admin.careseeker.com/...) ─────────────────────────────────

export enum AdminRoute {
  Dashboard = "dashboard",
  Clients = "clients",
  NewClient = "newClient",
  ClientDetails = "clientDetails",
  EditClient = "editClient",
  ClientCareNeeds = "clientCareNeeds",
  CareProviders = "careProviders",
  NewProvider = "newProvider",
  ProviderDetails = "providerDetails",
  EditProvider = "editProvider",
  ProviderServices = "providerServices",
  ProviderAvailability = "providerAvailability",
  OpenJobs = "openJobs",
  NewJob = "newJob",
  JobDetails = "jobDetails",
  EditJob = "editJob",
  PaymentsHistory = "paymentsHistory",
  Reports = "reports",
}

export const ADMIN_ROUTE_PATHS: Record<AdminRoute, string> = {
  [AdminRoute.Dashboard]: "/dashboard",
  /** Client (care seeker) accounts; `/careseekers` redirects here. */
  [AdminRoute.Clients]: "/clients",
  [AdminRoute.NewClient]: "/clients/new",
  /** A client's page: `clientPath()` in `services/admin/pages/Clients/clientLinks.ts`. */
  [AdminRoute.ClientDetails]: "/clients/:clientId",
  [AdminRoute.EditClient]: "/clients/:clientId/edit",
  [AdminRoute.ClientCareNeeds]: "/clients/:clientId/care-needs",
  [AdminRoute.CareProviders]: "/care-providers",
  [AdminRoute.NewProvider]: "/care-providers/new",
  /** A provider's page: `providerPath()` in `services/admin/pages/Providers/providerLinks.ts`. */
  [AdminRoute.ProviderDetails]: "/care-providers/:providerId",
  [AdminRoute.EditProvider]: "/care-providers/:providerId/edit",
  [AdminRoute.ProviderServices]: "/care-providers/:providerId/services",
  [AdminRoute.ProviderAvailability]: "/care-providers/:providerId/availability",
  [AdminRoute.OpenJobs]: "/open-jobs",
  [AdminRoute.NewJob]: "/open-jobs/new",
  /** A job's page: `jobPath()` in `services/admin/pages/Jobs/jobLinks.ts`. */
  [AdminRoute.JobDetails]: "/open-jobs/:jobId",
  [AdminRoute.EditJob]: "/open-jobs/:jobId/edit",
  [AdminRoute.PaymentsHistory]: "/payments-history",
  [AdminRoute.Reports]: "/reports",
};

// ─── Care Seeker Routes (client.careseeker.com/...) ──────────────────────────

export enum SeekerRoute {
  Dashboard = "dashboard",
  Overview = "overview",
  Login = "login",
  Register = "register",
  RegistrationReview = "registrationReview",
  Jobs = "jobs",
  NewJob = "newJob",
  JobDetails = "jobDetails",
  EditJob = "editJob",
  History = "history",
  SavedProviders = "savedProviders",
  Explore = "explore",
  Notifications = "notifications",
  MyAccount = "myAccount",
  ReviewsRatings = "reviewsRatings",
  Messages = "messages",
  SubscriptionsPayments = "subscriptionsPayments",
}

export const SEEKER_ROUTE_PATHS: Record<SeekerRoute, string> = {
  [SeekerRoute.Dashboard]: "/",
  [SeekerRoute.Overview]: "/overview",
  [SeekerRoute.Login]: "/login",
  [SeekerRoute.Register]: "/register",
  [SeekerRoute.RegistrationReview]: "/register/review",
  [SeekerRoute.Jobs]: "/jobs",
  [SeekerRoute.NewJob]: "/jobs/new",
  /** A job's own page: `jobPath()` in `services/client/pages/Job/jobLinks.ts`. */
  [SeekerRoute.JobDetails]: "/jobs/:jobId",
  [SeekerRoute.EditJob]: "/jobs/:jobId/edit",
  [SeekerRoute.History]: "/history",
  [SeekerRoute.SavedProviders]: "/saved",
  [SeekerRoute.Explore]: "/explore",
  [SeekerRoute.Notifications]: "/notifications",
  [SeekerRoute.MyAccount]: "/me",
  [SeekerRoute.ReviewsRatings]: "/reviews-ratings",
  [SeekerRoute.Messages]: "/messages",
  [SeekerRoute.SubscriptionsPayments]: "/subscriptions-payments",
};

// ─── Care Provider Routes (provider.careseeker.com/...) ──────────────────────

export enum ProviderRoute {
  Dashboard = "dashboard",
  Overview = "overview",
  Login = "login",
  Register = "register",
  OpenJobs = "openJobs",
  JobDetails = "jobDetails",
  ProfilePersonalInformation = "profilePersonalInformation",
  ProfileServicesOffered = "profileServicesOffered",
  ProfileExperience = "profileExperience",
  ProfileEducationCertifications = "profileEducationCertifications",
  ProfileLanguages = "profileLanguages",
  ProfileHourlyRates = "profileHourlyRates",
  ProfilePhotos = "profilePhotos",
  ProfileEdit = "profileEdit",
  Availability = "availability",
  AvailabilityCalendar = "availabilityCalendar",
  AvailabilityTimeSlots = "availabilityTimeSlots",
  CareRequests = "careRequests",
  CareRequestsActive = "careRequestsActive",
  CareRequestsCompleted = "careRequestsCompleted",
  Reviews = "reviews",
  Notifications = "notifications",
  Verification = "verification",
  AccountSettings = "accountSettings",
  Earnings = "earnings",
  EarningsPayouts = "earningsPayouts",
  EarningsTaxDocuments = "earningsTaxDocuments",
  EarningsReports = "earningsReports",
}

export const PROVIDER_ROUTE_PATHS: Record<ProviderRoute, string> = {
  [ProviderRoute.Dashboard]: "/",
  [ProviderRoute.Overview]: "/overview",
  [ProviderRoute.Login]: "/login",
  [ProviderRoute.Register]: "/register",
  /** Job posts looking for a caregiver (`services/provider/pages/OpenJobs/`). */
  [ProviderRoute.OpenJobs]: "/jobs",
  /** One job post: `providerJobPath()` in `services/provider/pages/Job/jobLinks.ts`. */
  [ProviderRoute.JobDetails]: "/jobs/:jobId",
  [ProviderRoute.ProfilePersonalInformation]: "/profile/personal-information",
  [ProviderRoute.ProfileServicesOffered]: "/profile/services-offered",
  [ProviderRoute.ProfileExperience]: "/profile/experience",
  [ProviderRoute.ProfileEducationCertifications]:
    "/profile/education-certifications",
  [ProviderRoute.ProfileLanguages]: "/profile/languages",
  [ProviderRoute.ProfileHourlyRates]: "/profile/hourly-rates",
  [ProviderRoute.ProfilePhotos]: "/profile/photos",
  [ProviderRoute.ProfileEdit]: "/profile/edit",
  [ProviderRoute.Availability]: "/availability",
  [ProviderRoute.AvailabilityCalendar]: "/availability/calendar",
  [ProviderRoute.AvailabilityTimeSlots]: "/availability/time-slots",
  [ProviderRoute.CareRequests]: "/care-requests",
  [ProviderRoute.CareRequestsActive]: "/care-requests/active",
  [ProviderRoute.CareRequestsCompleted]: "/care-requests/completed",
  [ProviderRoute.Reviews]: "/reviews",
  [ProviderRoute.Notifications]: "/notifications",
  [ProviderRoute.Verification]: "/verification",
  [ProviderRoute.AccountSettings]: "/account-settings",
  [ProviderRoute.Earnings]: "/earnings",
  [ProviderRoute.EarningsPayouts]: "/earnings/payouts",
  [ProviderRoute.EarningsTaxDocuments]: "/earnings/tax-documents",
  [ProviderRoute.EarningsReports]: "/earnings/reports",
};

export const providerCareRequestDetailsPath = (requestId: string) =>
  `/care-requests/${requestId}`;
