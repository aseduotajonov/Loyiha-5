import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
export async function importAdmin(request?: Request) {
  const session = await getServerSession(authOptions);
  return session?.user?.role === "ADMIN" &&
    session.user.id &&
    (!request || request.method === "GET" || hasTrustedRequestOrigin(request))
    ? session.user.id
    : null;
}
