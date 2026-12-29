import { cleanDetails, isBadEntry, json, loadEntry, markPaid, readJson, refuseAdmin, price, saveEntry } from '../lib/entries.mjs';
import { sendEmails } from '../lib/email.mjs';

export default async req => {
  const refused = refuseAdmin(req);
  if (refused) return refused;
  const { entryId, entry: changes = {} } = await readJson(req);
  const entry = await loadEntry(entryId);
  if (!entry) return json({ error: 'Entry not found.' }, 404);
  if (!['pending', 'paid', 'cancelled'].includes(changes.status)) return json({ error: 'Unknown status.' }, 400);
  try {
    Object.assign(entry, cleanDetails(changes, entry.kind), { editedAt: new Date().toISOString() });
    price(entry);
    if (changes.status === 'paid' && typeof entry.amountPaidGBP !== 'number') markPaid(entry, entry.totalGBP, 'admin');
    if (changes.status === 'pending') for (const k of ['paidAt', 'amountPaidGBP', 'confirmedVia']) delete entry[k];
    entry.status = changes.status;
    await saveEntry(entry);
    await sendEmails(entry); // only for a paid entry that has not had its emails
    return json({ entry });
  } catch (err) {
    if (isBadEntry(err)) return json({ error: err.message }, 400);
    console.error('admin-update-entry failed:', err);
    return json({ error: 'Could not save the changes.' }, 500);
  }
};
