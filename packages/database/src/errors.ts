export type DomainErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'MFA_REQUIRED'
  | 'NOT_FOUND'
  | 'LISTING_NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'IDEMPOTENCY_CONFLICT'
  | 'INSUFFICIENT_CREDITS'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'NOT_IMPLEMENTED';

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly httpStatus: number;
  readonly details?: unknown;

  constructor(
    code: DomainErrorCode,
    httpStatus: number,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

export function isDomainError(err: unknown): err is DomainError {
  return (
    err instanceof DomainError ||
    (typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      'httpStatus' in err &&
      typeof (err as { code?: unknown }).code === 'string' &&
      typeof (err as { httpStatus?: unknown }).httpStatus === 'number')
  );
}
