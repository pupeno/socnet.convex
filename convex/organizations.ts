import { internalMutation, internalQuery } from './_generated/server';
import { v } from 'convex/values';
import { internal } from './_generated/api';
import { Doc, Id } from './_generated/dataModel';


export const organizationV = v.object({
  _id: v.id('organizations'),
  _creationTime: v.number(),
  workosId: v.string(),
});

/**
 * Get an organization by its WorkOS ID, or return null if not found.
 */
export const getByWorkosId = internalQuery({
  args: {
    workosOrgId: v.string(),
  },
  returns: v.union(organizationV, v.null()),
  handler: async (ctx, args) => {
    return await ctx.db.query('organizations')
      .withIndex('by_workosId', (q) => q.eq('workosId', args.workosOrgId))
      .unique();
  },
});

/**
 * Get an organization by WorkOS ID, creating it if it doesn't exist.
 * This is idempotent - calling it multiple times with the same workosId
 * will return the same organization ID.
 */
export const getOrCreateByWorkosId = internalMutation({
  args: {
    workosOrgId: v.string(),
  },
  returns: organizationV,
  handler: async (ctx, args): Promise<Doc<'organizations'>> => {
    // First, try to find existing organization
    let org = await ctx.runQuery(internal.organizations.getByWorkosId, { workosOrgId: args.workosOrgId });
    if (org) {
      return org;
    }

    // If not found, create it
    org = await ctx.db.get(await ctx.db.insert('organizations', { workosId: args.workosOrgId, }));
    if (!org) {
      throw new Error('Unexpected error creating organization');
    }
    return org;
  },
});
