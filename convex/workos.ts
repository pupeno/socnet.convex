"use node";

import { internalAction } from './_generated/server';
import { v } from 'convex/values';
import { WorkOS } from '@workos-inc/node';

const workos = new WorkOS(process.env.WORKOS_API_KEY);

/**
 * Get or create an organization for a user.
 * First checks if the user has any organization memberships.
 * If they do, returns the first organization ID.
 * If they don't, creates a new organization and adds the user to it.
 */
export const getOrCreateUserOrganization = internalAction({
  args: {
    userId: v.string(), // WorkOS user ID (from identity.subject)
  },
  returns: v.string(), // WorkOS organization ID
  handler: async (ctx, args) => {
    // First, check if user has any organization memberships and if so, return the first (only one org per user).
    const memberships = await workos.userManagement.listOrganizationMemberships({ userId: args.userId });
    if (memberships.data && memberships.data.length > 0) {
      return memberships.data[0].organizationId;
    }

    // We'll have to create an organization for the user, so let's build up the name.
    const user = await workos.userManagement.getUser(args.userId);
    let organizationName: string;
    if (user.firstName && user.lastName) {
      organizationName = `${user.firstName} ${user.lastName}`;
    } else {
      organizationName = user.email;
    }

    // Create org and add user to it.
    const organization = await workos.organizations.createOrganization({ name: organizationName });

    // Add the user to the newly created organization
    await workos.userManagement.createOrganizationMembership({
      organizationId: organization.id,
      userId: args.userId,
    });

    return organization.id;
  },
});

/**
 * Extract WorkOS organization ID from the authenticated user's identity.
 * Returns null if user is not authenticated or if no organization ID is found.
 */
export function getWorkosOrgId(identity: any): string | null {
  return identity?.org_id ?? null;
}