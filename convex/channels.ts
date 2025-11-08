import { query, mutation } from './_generated/server';
import { v } from 'convex/values';
import { Doc, Id } from './_generated/dataModel';
import { getByWorkosId } from './organizations';
import { getWorkOsIds } from './auth';

/**
 * List all channels for the authenticated user's organization.
 */
export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id('channels'),
      _creationTime: v.number(),
      organizationId: v.id('organizations'),
      platform: v.union(v.literal('threads'), v.literal('bluesky')),
      handle: v.string(),
    })
  ),
  handler: async (ctx): Promise<Doc<'channels'>[]> => {
    const { workosOrgId } = await getWorkOsIds(ctx);
    const org = await getByWorkosId(ctx, workosOrgId);
    return await ctx.db.query('channels')
      .withIndex('by_organizationId', (q) => q.eq('organizationId', org._id))
      .collect();
  },
});

/**
 * Create a new channel for the authenticated user's organization.
 * 
 * Handles are stored cleanly without @ symbol:
 * - Threads: "username" (not "@username")
 * - Bluesky: "username" or "username.bsky.social" (not "@username")
 */
export const create = mutation({
  args: {
    platform: v.union(v.literal('threads'), v.literal('bluesky')),
    handle: v.string(), // Clean handle without @ symbol
  },
  returns: v.id('channels'),
  handler: async (ctx, args): Promise<Id<'channels'>> => {
    const { workosOrgId } = await getWorkOsIds(ctx);
    const org = await getByWorkosId(ctx, workosOrgId);
    return await ctx.db.insert('channels', {
      organizationId: org._id,
      platform: args.platform,
      handle: args.handle,
    });
  },
});

/**
 * Update the handle for an existing channel.
 * Only allows updating channels that belong to the authenticated user's organization.
 * 
 * Handles are stored cleanly without @ symbol.
 */
export const update = mutation({
  args: {
    channelId: v.id('channels'),
    handle: v.string(), // Clean handle without @ symbol
  },
  handler: async (ctx, args) => {
    const { workosOrgId } = await getWorkOsIds(ctx);
    const org = await getByWorkosId(ctx, workosOrgId);

    // Verify the channel belongs to the user's organization
    const channel = await ctx.db.get(args.channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }
    if (channel.organizationId !== org._id) {
      throw new Error('Access denied');
    }

    await ctx.db.patch(args.channelId, {
      handle: args.handle,
    });
  },
});

/**
 * Remove a channel.
 * Only allows removing channels that belong to the authenticated user's organization.
 */
export const remove = mutation({
  args: {
    channelId: v.id('channels'),
  },
  handler: async (ctx, args) => {
    const { workosOrgId } = await getWorkOsIds(ctx);
    const org = await getByWorkosId(ctx, workosOrgId);

    // Verify the channel belongs to the user's organization
    const channel = await ctx.db.get(args.channelId);
    if (!channel) {
      throw new Error('Channel not found');
    }
    if (channel.organizationId !== org._id) {
      throw new Error('Access denied');
    }

    await ctx.db.delete(args.channelId);
  },
});

