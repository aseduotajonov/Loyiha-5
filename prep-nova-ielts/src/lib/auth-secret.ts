const localDevelopmentSecret =
  "prepnova-local-development-auth-secret-v1-do-not-use-in-production";

export function getAuthSecret() {
  const configuredSecret = process.env.NEXTAUTH_SECRET?.trim();

  if (configuredSecret) return configuredSecret;
  if (process.env.NODE_ENV === "production") return undefined;

  return localDevelopmentSecret;
}
