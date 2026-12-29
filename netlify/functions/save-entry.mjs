import site from '../../public/site.js';
import { cleanDetails, codeIsFree, codesInUse, isBadEntry, isClosed, json, markPaid, newIds, price, readJson, saveEntry, tidyCode } from '../lib/entries.mjs';
import { cardPayments } from '../lib/payments.mjs';
import { emailsReady, sendEmails } from '../lib/email.mjs';

// Checks and stores a new entry, and works out what is owed
export default async req => {
  // A quick check of what is switched on
  if (req.method === 'GET') return json({ open: !site.entriesClosed(), tickets: !site.ticketsClosed(), payments: cardPayments(), emails: emailsReady(), codes: codesInUse() });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const body = await readJson(req), kind = body.kind === 'tickets' ? 'tickets' : 'entry';
  if (isClosed(kind)) return json({ error: kind === 'tickets' ? 'Ticket sales have closed.' : 'Entries are now closed.', closed: true }, 403);
  if (!cardPayments()) return json({ error: 'Online payment is not open yet.' }, 503);
  if (body.website) return json({ error: 'Could not save this entry.' }, 400); // hidden box that only bots fill in
  try {
    const details = cleanDetails(body, kind), code = kind === 'entry' ? tidyCode(body.freePlayerCode) : '';
    if (code && !(await codeIsFree(code))) return json({ error: 'That free player code is not valid, or has already been used. Please correct it or clear the box.' }, 400);
    const entry = price({ ...newIds(), kind, status: 'pending', createdAt: new Date().toISOString(), ...details, freePlayerCode: code }, site.ukToday());
    if (entry.totalGBP === 0) markPaid(entry, 0, 'free player code');
    await saveEntry(entry);
    await sendEmails(entry);
    return json({ entryId: entry.entryId, total: entry.totalGBP });
  } catch (err) {
    if (isBadEntry(err)) return json({ error: err.message }, 400);
    console.error('save-entry failed:', err);
    return json({ error: 'We could not save your entry.' }, 500);
  }
};
