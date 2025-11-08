import { internalMutation, internalQuery } from './_generated/server';
import { v } from 'convex/values';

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
