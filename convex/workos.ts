import { internalAction } from './_generated/server';
import { v } from 'convex/values';
import { WorkOS } from '@workos-inc/node';
import { internal } from './_generated/api';

const workos = new WorkOS(process.env.WORKOS_API_KEY);

/**
 * Sync a workos user and org.
 */
export const syncWorkos = internalAction({
  args: {
    workosUserId: v.string(),
    workosOrgId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let workosOrgId = args.workosOrgId

    // Let's double check this user doesn't belong to an organization (so that this action can be called without the org ID).
    if (!workosOrgId) {
      const memberships = await workos.userManagement.listOrganizationMemberships({ userId: args.workosUserId });
      if (memberships.data && memberships.data.length > 0) {
        workosOrgId = memberships.data[0].organizationId;
      }
    }

    // The user doesn't belong to any organization, so we need to create one.
    if (!workosOrgId) {
      // Get the user details to use them to generate the organization name.
      const user = await workos.userManagement.getUser(args.workosUserId);
      let organizationName: string;
      if (user.firstName && user.lastName) {
        organizationName = `${user.firstName} ${user.lastName}`;
      } else {
        organizationName = user.email;
      }

      // Create organization in WorkOS.
      const organization = await workos.organizations.createOrganization({ name: organizationName });
      workosOrgId = organization.id;

      // Add the user to the newly created organization
      await workos.userManagement.createOrganizationMembership({ organizationId: organization.id, userId: args.workosUserId });
    }

    // Ensure the organization exists in Convex.
    await ctx.runMutation(internal.organizations.getOrCreateByWorkosId, { workosOrgId });
  },
});
