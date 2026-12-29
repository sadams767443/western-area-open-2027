import { json, readJson } from '../lib/entries.mjs';
import { cardPayments, getCheckout, settle } from '../lib/payments.mjs';

// Stripe calls this when a payment finishes, so an entry is marked paid even if the
// browser was closed. The message is not trusted: the checkout is fetched from Stripe.
export default async req => {
  const id = (await readJson(req)).data?.object?.id;
  if (req.method === 'POST' && typeof id === 'string' && id.startsWith('cs_') && cardPayments()) {
    try { await settle(await getCheckout(id)); }
    catch (err) { console.error('stripe-webhook failed for checkout', id, err); return json({ error: 'Try again' }, 500); }
  }
  return new Response(null, { status: 204 });
};
