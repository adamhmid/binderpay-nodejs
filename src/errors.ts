/** Base runtime error thrown by the SDK. */
export class BinderPayError extends Error {
  /** HTTP status from the API, if any. */
  public readonly status?: number;
  /** Response code from the SNAP body (e.g. "2002700"). */
  public readonly responseCode?: string;
  /** Raw response body from the API, if any. */
  public readonly responseBody?: unknown;

  constructor(
    message: string,
    options?: { status?: number; responseCode?: string; responseBody?: unknown },
  ) {
    super(message);
    this.name = 'BinderPayError';
    this.status = options?.status;
    this.responseCode = options?.responseCode;
    this.responseBody = options?.responseBody;
  }
}

/** Thrown when the RSA-SHA256 signature cannot be generated or verified. */
export class SignatureError extends BinderPayError {
  constructor(message: string) {
    super(message);
    this.name = 'SignatureError';
  }
}

/** Thrown when a request/parameter fails SDK-side validation. */
export class ValidationError extends BinderPayError {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** Thrown when an HTTP request cannot be completed. */
export class TransportError extends BinderPayError {
  public readonly cause?: unknown;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = 'TransportError';
    this.cause = options?.cause;
  }
}
