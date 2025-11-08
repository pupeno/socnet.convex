import { internalMutation, internalQuery, QueryCtx, MutationCtx } from './_generated/server';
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
 * This is a helper function that can be called directly from queries/mutations.
 * For actions, use the internalQuery wrapper below.
 */
export async function getByWorkosId(ctx: QueryCtx | MutationCtx, workosOrgId: string) {
  const org = await ctx.db.query('organizations')
    .withIndex('by_workosId', (q) => q.eq('workosId', workosOrgId))
    .unique();
  if (!org) {
    throw new Error(`Organization with WorkOS ID ${workosOrgId} not found`);
  }
  return org;
}

/**
 * Internal query wrapper for getByWorkosId, used when called from actions.
 */
export const getByWorkosIdQuery = internalQuery({
  args: {
    workosOrgId: v.string(),
  },
  returns: v.union(organizationV, v.null()),
  handler: async (ctx, args) => {
    return await getByWorkosId(ctx, args.workosOrgId);
  },
});

/**
 * Given a WorkOS organization ID, get or create the organization in Convex.
 * This is a helper function that can be called directly from mutations.
 * For actions, use the internalMutation wrapper below.
 */
export async function getOrCreateByWorkosId(
  ctx: MutationCtx,
  workosOrgId: string
): Promise<Doc<'organizations'>> {
  // First, try to find existing organization
  let org = await getByWorkosId(ctx, workosOrgId);
  if (org) {
    return org;
  }

  // If not found, create it
  org = await ctx.db.get(await ctx.db.insert('organizations', { workosId: workosOrgId }));
  if (!org) {
    throw new Error('Unexpected error creating organization');
  }
  return org;
}

/**
 * Internal mutation wrapper for getOrCreateByWorkosId, used when called from actions.
 */
export const getOrCreateByWorkosIdMutation = internalMutation({
  args: { workosOrgId: v.string() },
  returns: organizationV,
  handler: async (ctx, args): Promise<Doc<'organizations'>> => {
    return await getOrCreateByWorkosId(ctx, args.workosOrgId);
  },
});
