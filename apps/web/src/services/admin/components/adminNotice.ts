/**
 * One-off success messages after an action ("Client created"), passed in
 * the router state of the next page and shown by `AdminNoticeSnackbar` (in
 * the admin layout):
 *
 *   navigate(path, { state: adminNotice("Client created.") });
 */
export type AdminNoticeState = { adminNotice: string };

export const adminNotice = (message: string): AdminNoticeState => ({
  adminNotice: message,
});

export const readAdminNotice = (state: unknown): string | null =>
  state &&
  typeof state === "object" &&
  typeof (state as Partial<AdminNoticeState>).adminNotice === "string"
    ? (state as AdminNoticeState).adminNotice
    : null;
