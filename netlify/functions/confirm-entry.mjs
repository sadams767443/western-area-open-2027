import site from '../../public/site.js';
import { isClosed, json, loadEntry, price } from '../lib/entries.mjs';
import { cardPayments, getCheckout, settle } from '../lib/payments.mjs';

// Tells the thank-you page how an entry stands. Returns only what that page shows.
export default async req => {
  try {
    let entry = await loadEntry(new URL(req.url).searchParams.get('entry_id'));
    if (!entry) return json({ error: 'We could not find this entry.' }, 404);
    if (entry.status === 'pending' && entry.checkoutId && cardPayments()) entry = (await settle(await getCheckout(entry.checkoutId))) || entry;
    if (entry.status === 'pending') price(entry, site.ukToday()); // the price they would pay now
    return json({
      status: entry.status, reference: entry.reference, totalGBP: entry.totalGBP, emailed: !!entry.emailedAt, canPay: cardPayments(), closed: isClosed(entry.kind), kind: entry.kind,
      discountGBP: entry.discountGBP, tickets: site.ticketsText(entry.spectators), ticketsGBP: entry.ticketsGBP, name: entry.contact.name, players: entry.players.map(p => ({ name: `${p.firstName} ${p.lastName}`, event: site.eventsText(p), camp: !!p.camp, feeGBP: p.feeGBP + (p.campGBP || 0) })),
    });
  } catch (err) {
    console.error('confirm-entry failed:', err);
    return json({ error: 'We could not check this payment just now. Please refresh the page in a minute.' }, 502);
  }
};
