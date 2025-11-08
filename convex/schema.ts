import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  organizations: defineTable({
    workosId: v.string(),
  }).index('by_workosId', ['workosId']),

  channels: defineTable({
    organizationId: v.id('organizations'),
    platform: v.union(v.literal('threads'), v.literal('bluesky')),
    handle: v.string(),
  })
    .index('by_organizationId', ['organizationId']),
});
