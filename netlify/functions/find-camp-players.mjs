import { findForCamp, json, readJson } from '../lib/entries.mjs';

// For the camp page: lists the players on an earlier entry. Sends names only, and never
// dates of birth, licence numbers or contact details, which stay on the server.
export default async req => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const { reference, email } = await readJson(req), found = await findForCamp(reference, email);
    if (!found) return json({ error: 'We could not find an entry with that reference and email address. Please check both, or enter the details yourself.' }, 404);
    return json({ players: found.players.map(({ player: p, problem }) => ({ name: `${p.firstName} ${p.lastName}`, problem })) });
  } catch (err) {
    console.error('find-camp-players failed:', err);
    return json({ error: 'We could not look up that entry just now. Please try again.' }, 500);
  }
};
