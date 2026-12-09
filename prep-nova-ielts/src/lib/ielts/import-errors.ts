export type ImportStage =
  "extraction" | "answer_key" | "structuring" | "saving";

export function importStorageFailureMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return /encoding|character.*byte sequence/i.test(message)
    ? "The database cannot store a character from the extracted text. The database must use UTF-8 encoding; the uploaded PDF is retained."
    : "Unable to save import progress to the database. Please retry.";
}

export function validationDetails(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
) {
  return issues
    .slice(0, 3)
    .map(
      (issue) =>
        `${issue.path.map(String).join(".") || "document"}: ${issue.message}`,
    )
    .join("; ");
}

export function importFailureMessage(error: unknown, stage: ImportStage) {
  const labels: Record<ImportStage, string> = {
    extraction: "Reading PDF pages",
    answer_key: "Reading the answer key",
    structuring: "Structuring extracted content",
    saving: "Saving the extracted draft",
  };
  let detail =
    error instanceof Error ? error.message : "Unexpected importer error.";
  if (
    error instanceof Error &&
    "issues" in error &&
    Array.isArray(error.issues)
  ) {
    detail = validationDetails(error.issues);
  }
  return `${labels[stage]} failed. ${detail.slice(0, 320)} Your uploaded PDF is retained. Retry or open Review.`.slice(
    0,
    500,
  );
}
