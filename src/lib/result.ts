export type DomainErrorCode =
  | 'not_found'
  | 'invalid_input'
  | 'invalid_state'
  | 'conflict'
  | 'unauthorized'
  | 'unexpected';

export interface DomainError {
  code: DomainErrorCode;
  message: string;
}

export type Result<T, E = DomainError> = { ok: true; value: T } | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = (code: DomainErrorCode, message: string): Result<never, DomainError> => ({
  ok: false,
  error: { code, message },
});
