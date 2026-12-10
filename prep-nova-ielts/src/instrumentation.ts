import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { sendOperatorAlert } = await import("@/lib/alerts");
  const message = err instanceof Error ? err.message : String(err);
  const digest =
    typeof err === "object" && err !== null && "digest" in err
      ? String(err.digest)
      : undefined;

  await sendOperatorAlert("Server error", {
    message,
    digest,
    method: request.method,
    path: request.path.split("?")[0],
    route: context.routePath,
    type: context.routeType,
  });
};
