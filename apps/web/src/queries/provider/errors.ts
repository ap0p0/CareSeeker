export type ProviderAuthApiErrorCode =
  | "DUPLICATE_EMAIL"
  | "VALIDATION_ERROR"
  | "AUTH_SIGNUP_FAILED"
  /** A rule about the *current state* was broken (e.g. already applied). */
  | "CONFLICT"
  | "UNKNOWN_ERROR";

export class ProviderAuthApiError extends Error {
  code: ProviderAuthApiErrorCode;

  constructor(
    message: string,
    code: ProviderAuthApiErrorCode = "UNKNOWN_ERROR",
  ) {
    super(message);
    this.name = "ProviderAuthApiError";
    this.code = code;
  }
}
