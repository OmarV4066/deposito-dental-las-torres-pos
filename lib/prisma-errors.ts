export function hasPrismaErrorCode(error: unknown, code: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export function isUniqueConstraintError(error: unknown) {
  return hasPrismaErrorCode(error, "P2002");
}

export function isRecordNotFoundError(error: unknown) {
  return hasPrismaErrorCode(error, "P2025");
}
