import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { buildSessionPayload } from "@/lib/auth/session-payload";

export const GET = createApiHandler({
  allowPasswordChangePending: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    return successResponse(await buildSessionPayload(principal));
  },
});
