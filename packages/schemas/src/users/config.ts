import { z } from 'zod';

export const envConfigEndpointResultSchema = z.object({
  // null when the deployment takes no card payment (no Stripe key)
  stripePublicKey: z.string().nullable(),
  // the address a visitor may write to: EMAIL_REPLY_TO, made public here
  // (anyone may read it), null when unset
  contact: z.string().nullable(),
});
