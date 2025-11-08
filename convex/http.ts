import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { WorkOS } from "@workos-inc/node";

const http = httpRouter();
const workos = new WorkOS(process.env.WORKOS_API_KEY);

/**
 * WorkOS webhook handler
 * Receives webhook events from WorkOS and syncs organizations
 */
http.route({
  path: "/webhooks/workos",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const payload = JSON.parse(await request.text());

    // Verify webhook signature using WorkOS SDK
    await workos.webhooks.verifyHeader({
      payload: payload,
      sigHeader: request.headers.get("workos-signature")!,
      secret: process.env.WORKOS_WEBHOOK_SECRET!,
    });

    if (payload.event === "session.created") {
      await ctx.runAction(internal.workos.syncWorkos, {
        workosUserId: payload.data.user_id,
        workosOrgId: payload.data.organization_id,
      });
    }

    // Acknowledge other events but don't process them
    return new Response(
      JSON.stringify({ received: true, event: payload.event }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  }),
});

export default http;
