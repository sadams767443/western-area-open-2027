import { json, loadEntry, readJson, refuseAdmin } from '../lib/entries.mjs';
import { missingSettings, sendEmails } from '../lib/email.mjs';

// Sends both emails for a paid entry again, and says what went wrong if they fail
export default async req => {
  const refused = refuseAdmin(req);
  if (refused) return refused;
  try {
    const entry = await loadEntry((await readJson(req)).entryId);
    if (!entry) return json({ error: 'Entry not found.' }, 404);
    if (entry.status !== 'paid') return json({ error: 'Emails only go out for paid entries.' }, 400);
    const missing = missingSettings();
    if (missing.length) return json({ error: `Emails are not set up. Missing in Netlify: ${missing.join(', ')}.` }, 400);
    await sendEmails(entry, true);
    return json({ entry });
  } catch (err) {
    console.error('admin-resend-emails failed:', err);
    return json({ error: 'Could not send the emails.' }, 500);
  }
};
