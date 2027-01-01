import site from '../../public/site.js';
import { closedText, isClosed, loadEntry, markPaid, price, saveEntry, validId } from './entries.mjs';
import { sendEmails } from './email.mjs';

// Card payment, and with it the entry form, is on once the Stripe key is in Netlify
export const cardPayments = () => !!process.env.STRIPE_SECRET_KEY;

const stripe = async (path, body) => {
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Stripe-Version': '2024-06-20', ...(body && { 'Content-Type': 'application/x-www-form-urlencoded' }) },
    body: body && new URLSearchParams(body).toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe error ${res.status}: ${data.error?.message || 'no details'}`);
  return data;
};
export const getCheckout = id => stripe('/' + encodeURIComponent(id));

// Returns the Stripe payment page for an entry, reusing one that is still open.
// Returns null if the entry turns out to be paid already.
export const paymentPage = async (entry, origin) => {
  price(entry, site.ukToday());
  const pence = Math.round(entry.totalGBP * 100);
  if (entry.checkoutId) {
    const old = await getCheckout(entry.checkoutId);
    if (old.payment_status === 'paid') { await settle(old); return null; }
    if (old.status === 'open') {
      if (old.amount_total === pence && old.url) return old.url;
      await stripe(`/${encodeURIComponent(old.id)}/expire`, {}); // the total has changed since
    }
  }
  if (isClosed(entry.kind)) throw Object.assign(new Error(`${closedText(entry.kind)}, so this can no longer be paid for online.`), { forVisitor: true });
  const back = `${origin}/thankyou.html?entry_id=${entry.entryId}`, n = entry.players.length, camp = entry.players.filter(p => p.camp).length;
  const made = await stripe('', {
    mode: 'payment', 'payment_method_types[0]': 'card', client_reference_id: entry.entryId, customer_email: entry.contact.email,
    'line_items[0][quantity]': 1, 'line_items[0][price_data][currency]': 'gbp', 'line_items[0][price_data][unit_amount]': pence,
    'line_items[0][price_data][product_data][name]': site.EVENT_NAME,
    'line_items[0][price_data][product_data][description]': [`${entry.reference}:`, [n && entry.kind !== 'camp' && `${n} ${n === 1 ? 'player' : 'players'}`, camp && `training camp for ${camp}`, site.ticketsText(entry.spectators) && `spectators: ${site.ticketsText(entry.spectators)}`, entry.freePlayerCode && 'free player code used'].filter(Boolean).join(', ')].join(' '),
    'payment_intent_data[description]': `${site.EVENT_NAME}: ${entry.reference}`,
    success_url: back, cancel_url: back,
    expires_at: Math.floor(Date.now() / 1000) + 3600, // the payment page stays open for an hour
  });
  Object.assign(entry, { checkoutId: made.id, checkoutIds: [...(entry.checkoutIds || []), made.id] });
  await saveEntry(entry);
  return made.url;
};

// Marks an entry paid, given a checkout that was fetched from Stripe itself
export const settle = async checkout => {
  const id = checkout.client_reference_id;
  const entry = validId(id) ? await loadEntry(id) : null;
  if (!entry || checkout.payment_status !== 'paid' || !(entry.checkoutIds || []).includes(checkout.id)) return entry;
  if (entry.status !== 'paid') {
    markPaid(entry, checkout.amount_total / 100, 'stripe');
    await saveEntry(entry);
    await sendEmails(entry);
  }
  return entry;
};
