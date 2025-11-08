import { internalMutation, internalQuery } from './_generated/server';
import { v } from 'convex/values';
import { Id } from './_generated/dataModel';
import { getWorkosOrgId } from './workos';
import { internal } from './_generated/api';

/**
 * Get an organization by its WorkOS ID, or return null if not found.
 */
export const getByWorkosId = internalQuery({
  args: {
    workosId: v.string(),
  },
  returns: v.union(v.id('organizations'), v.null()),
  handler: async (ctx, args) => {
    const org = await ctx.db.query('organizations')
      .withIndex('by_workosId', (q) => q.eq('workosId', args.workosId))
      .unique();
    return org?._id ?? null;
  },
});

/**
 * Get an organization by WorkOS ID, creating it if it doesn't exist.
 * This is idempotent - calling it multiple times with the same workosId
 * will return the same organization ID.
 */
export const getOrCreate = internalMutation({
  args: {
    workosId: v.string(),
  },
  returns: v.id('organizations'),
  handler: async (ctx, args) => {
    // First, try to find existing organization
    const existing = await ctx.db
      .query('organizations')
      .withIndex('by_workosId', (q) => q.eq('workosId', args.workosId))
      .unique();
    if (existing) {
      return existing._id;
    }

    // If not found, create it
    return await ctx.db.insert('organizations', {
      workosId: args.workosId,
    });
  },
});


/**
 * Get the organization ID for the authenticated user in an action context.
 * Can fetch or create organization via WorkOS API if org_id is not in token.
 */
export async function getCurrentOrganization(ctx: any): Promise<Id<'organizations'>> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error('Access denied');
  }

  // Get user ID for tracking (always available)
  const userId = identity.subject;
  if (!userId) {
    throw new Error('User ID not found in identity token');
  }

  let workosOrgId = getWorkosOrgId(identity);

  // If org_id is not in the token, fetch or create organization via WorkOS API
  if (!workosOrgId) {
    // Call action to get or create organization in WorkOS
    workosOrgId = await ctx.runAction(internal.workos.getOrCreateUserOrganization, { userId: userId });
  }

  // Get or create the organization in our database
  return await ctx.runMutation(internal.organizations.getOrCreate, { workosId: workosOrgId });
}