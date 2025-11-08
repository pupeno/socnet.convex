import { Id } from './_generated/dataModel';
import { internal } from './_generated/api';


/**
 * Extract WorkOS organization ID from the authenticated user's identity.
 * Returns null if user is not authenticated or if no organization ID is found.
 */
export async function getCurrentWorkosOrgId(ctx: any): Promise<any> {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
        throw new Error('Access denied');
    }

    return {
        workosOrgId: identity?.org_id ?? null,
        workosUserId: identity?.subject ?? null
    };
}

export async function getCurrentOrganization(ctx: any): Promise<Id<'organizations'>> {
    let { workosOrgId, workosUserId } = await getCurrentWorkosOrgId(ctx);

    if (!workosOrgId) {
        workosOrgId = await ctx.runAction(internal.workos.getOrCreateWorkosOrganization, { workosUserId });
    }

    return await ctx.runQuery(internal.organizations.getByWorkosId, { workosOrgId });
}

/**
 * Get the organization ID for the authenticated user in an action context.
 * Can fetch or create organization via WorkOS API if org_id is not in token.
 */
export async function getOrCreateCurrentOrganization(ctx: any): Promise<Id<'organizations'>> {
    let { workosOrgId, workosUserId } = await getCurrentWorkosOrgId(ctx);
    if (!workosOrgId) {
        workosOrgId = await ctx.runAction(internal.workos.getOrCreateWorkosOrganization, { workosUserId });
    }

    return await ctx.runMutation(internal.organizations.getOrCreateByWorkosId, { workosOrgId });
}