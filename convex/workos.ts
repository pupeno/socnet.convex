import { action } from './_generated/server';
import { WorkOS } from '@workos-inc/node';
import { internal } from './_generated/api';

const workos = new WorkOS(process.env.WORKOS_API_KEY);

/**
 * Syncs the current user and their organization in WorkOS and Convex.
 */
export const syncWorkos = action({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error('Access denied');
    }

    const workosUserId = identity.subject;
    let workosOrgId = typeof identity.org_id === 'string' ? identity.org_id : undefined;

    // The user doesn't belong to any organization, so we need to create one.
    if (!workosOrgId) {
      // Get the user details to use them to generate the organization name.
      const user = await workos.userManagement.getUser(workosUserId);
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
      await workos.userManagement.createOrganizationMembership({ organizationId: organization.id, userId: workosUserId });
    }

    // Ensure the organization exists in Convex.
    await ctx.runMutation(internal.organizations.getOrCreateByWorkosIdMutation, { workosOrgId });
  },
});
