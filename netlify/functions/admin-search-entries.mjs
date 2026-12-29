import { allEntries, json, readJson, refuseAdmin } from '../lib/entries.mjs';

export default async req => {
  const refused = refuseAdmin(req);
  if (refused) return refused;
  const { q } = await readJson(req), find = String(q || '').trim().toLowerCase();
  const hit = e => [e.reference, e.contact.name, e.contact.club, e.contact.email, e.contact.phone, ...e.players.map(p => `${p.firstName} ${p.lastName}`)].join(' ').toLowerCase().includes(find);
  return json({ entries: (await allEntries()).filter(hit).reverse() });
};
