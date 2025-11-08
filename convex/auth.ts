import { Id } from './_generated/dataModel';
import { internal } from './_generated/api';
import { MutationCtx, ActionCtx } from './_generated/server';
import { getOrCreateByWorkosId } from './organizations';

/**
 * Returns the workos user and organization ID from the authenticated user's identity.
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
