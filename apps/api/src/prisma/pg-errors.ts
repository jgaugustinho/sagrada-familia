const PG_UNIQUE_VIOLATION_CODE = '23505';

export function isUniqueViolation( error: unknown ): boolean {
  if ( !error || typeof error !== 'object' ) {
    return false;
  }

  const candidate = error as { code?: unknown; cause?: { code?: unknown } };
  return candidate.code === PG_UNIQUE_VIOLATION_CODE || candidate.cause?.code === PG_UNIQUE_VIOLATION_CODE;
}

export function getUniqueViolationConstraint( error: unknown ): string | null {
  if ( !isUniqueViolation( error ) ) {
    return null;
  }

  const candidate = error as { constraint?: unknown; cause?: { constraint?: unknown } };
  const constraint = candidate.constraint ?? candidate.cause?.constraint;
  return typeof constraint === 'string' ? constraint : null;
}
