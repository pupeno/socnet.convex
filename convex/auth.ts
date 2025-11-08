import { Id } from './_generated/dataModel';
import { internal } from './_generated/api';
import { MutationCtx, ActionCtx } from './_generated/server';
import { getOrCreateByWorkosId } from './organizations';


/**
 * Extract WorkOS organization ID from the authenticated user's identity.
 * Returns null if user is not authenticated or if no organization ID is found.
 */
export async function getWorkOsIds(ctx: any): Promise<any> {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
        throw new Error('Access denied');
    }

    if (!identity.org_id || typeof identity.org_id !== 'string') {
        throw new Error('Organization ID not found in token');
    }

    return { workosUserId: identity.subject, workosOrgId: identity.org_id };
}

export async function getCurrentOrganization(ctx: any): Promise<Id<'organizations'>> {
    let { workosOrgId, workosUserId } = await getWorkOsIds(ctx);
    console.log(await ctx.auth.getUserIdentity());

    if (!workosOrgId) {
        // workosOrgId = await ctx.runAction(internal.workos.syncWorkos, { workosUserId });
    }

    return await ctx.runQuery(internal.organizations.getByWorkosIdQuery, { workosOrgId });
}

/**
 * Get the organization ID for the authenticated user.
 * Can fetch or create organization via WorkOS API if org_id is not in token.
 * 
 * When called from mutations, calls the helper function directly (workosOrgId must be in token).
 * When called from actions, can sync WorkOS and uses the internalMutation wrapper.
 */
export async function getOrCreateCurrentOrganization(ctx: MutationCtx | ActionCtx): Promise<Id<'organizations'>> {
    let { workosOrgId, workosUserId } = await getWorkOsIds(ctx);

    // If we're in a mutation context, we can't call actions, so workosOrgId must be in token
    const isMutation = 'db' in ctx && 'insert' in ctx.db;

    if (!workosOrgId) {
        if (isMutation) {
            throw new Error('Organization ID not found in token and cannot sync from mutation context');
        }
        // Only actions can call other actions
        // workosOrgId = await (ctx as ActionCtx).runAction(internal.workos.syncWorkos, { workosUserId });
    }

    // If we're in a mutation context, call the helper directly
    if (isMutation) {
        const org = await getOrCreateByWorkosId(ctx as MutationCtx, workosOrgId);
        return org._id;
    }

    // Otherwise, we're in an action context, use the mutation wrapper
    const org = await (ctx as ActionCtx).runMutation(internal.organizations.getOrCreateByWorkosIdMutation, { workosOrgId });
    return org._id;
}