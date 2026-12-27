'use server';

import { redirect } from 'next/navigation';
import { createCheckoutSession, createCustomerPortalSession } from './stripe';
import { withTeam } from '@/lib/auth/middleware';
import { RATE_LIMITS } from '@/lib/auth/rate-limit';
import { z } from 'zod';

const priceIdSchema = z.string().min(1).max(255);

export const checkoutAction = withTeam(RATE_LIMITS.checkout, async (formData, team) => {
  const priceId = priceIdSchema.safeParse(formData.get('priceId'));
  if (!priceId.success) redirect('/pricing');

  await createCheckoutSession({ team: team, priceId: priceId.data });
});

export const customerPortalAction = withTeam(RATE_LIMITS.customerPortal, async (_, team) => {
  const portalSession = await createCustomerPortalSession(team);
  redirect(portalSession.url);
});
