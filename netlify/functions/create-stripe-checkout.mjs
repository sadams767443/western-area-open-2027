import { json, loadEntry, readJson } from '../lib/entries.mjs';
import { cardPayments, paymentPage } from '../lib/payments.mjs';

// Says where to send the browser next. The amount comes from the stored entry, never the browser.
export default async req => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const entry = await loadEntry((await readJson(req)).entryId);
    if (!entry) return json({ error: 'Entry not found.' }, 404);
    const thanks = `/thankyou.html?entry_id=${entry.entryId}`;
    if (entry.status !== 'pending' || !cardPayments()) return json({ url: thanks });
    return json({ url: (await paymentPage(entry, process.env.URL || new URL(req.url).origin)) || thanks });
  } catch (err) {
    if (err.forVisitor) return json({ error: err.message }, 409);
    console.error('create-stripe-checkout failed:', err);
    return json({ error: 'Your entry is saved, but the card payment page could not be opened.' }, 502);
  }
};
