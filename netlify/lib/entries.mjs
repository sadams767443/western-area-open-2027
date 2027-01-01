import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import site from '../../public/site.js';

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const readJson = async req => { try { return (await req.json()) || {}; } catch { return {}; } };

// Netlify normally connects storage by itself. If the log ever shows
// "MissingBlobsEnvironmentError", set the two variables below (see README).
const openStore = name => {
  const { NETLIFY_SITE_ID: siteID, NETLIFY_API_TOKEN: token } = process.env;
  return siteID && token ? getStore({ name, siteID, token }) : getStore({ name, consistency: 'strong' });
};
export const entriesStore = () => openStore('west-of-england-open-2027');
// True the first time it is called for an entry, and false after that
export const claimOnce = async id => (await openStore('west-of-england-open-2027-emails').set(id, 'sent', { onlyIfNew: true })).modified;
export const releaseClaim = id => openStore('west-of-england-open-2027-emails').delete(id);
export const validId = id => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
export const loadEntry = async id => (validId(id) ? entriesStore().get(id, { type: 'json' }) : null);
export const saveEntry = entry => entriesStore().setJSON(entry.entryId, entry);
export const allEntries = async () => {
  const store = entriesStore(), { blobs } = await store.list();
  const entries = await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' })));
  return entries.filter(Boolean).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
};

// Returns an error response, or null if the admin key is right
export const refuseAdmin = req => {
  if (!process.env.ADMIN_SECRET) return json({ error: 'ADMIN_SECRET has not been set in Netlify.' }, 500);
  const hash = s => createHash('sha256').update(s).digest();
  const ok = timingSafeEqual(hash(req.headers.get('x-admin-key') || ''), hash(process.env.ADMIN_SECRET));
  return ok ? null : json({ error: 'That admin key is not right.' }, 401);
};

const text = (v, max = 120) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');
class BadEntry extends Error {}
export const isBadEntry = err => err instanceof BadEntry;
const need = (v, what) => { if (!v) throw new BadEntry(`Please check: ${what}.`); return v; };

// Builds a clean entry from what was sent. Only these fields are kept, and categories
// and fees are worked out here, so neither can be set from the browser.
// "tickets" is an order for spectators only, with no club or players. "camp" is for the training camp only,
// so its players have no events.
export const cleanDetails = (body, kind = 'entry') => {
  const p = body.contact || {}, c = body.coach || {}, seats = body.spectators || {};
  const spectators = { adults: Number(seats.adults || 0), children: Number(seats.children || 0) };
  if (Object.values(spectators).some(n => !Number.isInteger(n) || n < 0 || n > 100)) throw new BadEntry('Please check the number of spectators.');
  const goodEmail = v => { if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v)) throw new BadEntry('Please check the email address.'); return v; };
  if (kind === 'tickets') {
    if (!spectators.adults) throw new BadEntry('Please add at least one adult. Children under 16 must come with an adult.');
    return { contact: { name: need(text(p.name), 'name'), phone: text(p.phone, 40), email: goodEmail(text(p.email, 200)) }, coach: null, spectators, players: [] };
  }
  const contact = {
    name: need(text(p.name), 'contact name'), club: need(text(p.club), 'club name'), county: need(text(p.county), 'county or region'),
    country: need(text(p.country), 'country'), clubCoach: text(p.clubCoach), phone: need(text(p.phone, 40), 'contact number'),
    email: need(text(p.email, 200), 'email address'), supportRequest: text(p.supportRequest, 1000),
  };
  goodEmail(contact.email);
  // A matside coach is optional, but needs all four details if one is given
  const coach = [c.name, c.licenceNumber, c.club, c.phone].some(v => text(v)) ? {
    name: need(text(c.name), 'coach name'), licenceNumber: need(text(c.licenceNumber, 40), 'coach licence number'),
    club: need(text(c.club), 'coach club'), phone: need(text(c.phone, 40), 'coach contact number'),
  } : null;
  if (!Array.isArray(body.players) || !body.players.length || body.players.length > 60) throw new BadEntry('Please enter between 1 and 60 players.');
  const players = body.players.map((x, i) => {
    const who = `player ${i + 1}, `, q = x || {}, weight = Number(q.weight), grade = need(text(q.grade, 40), who + 'grade');
    if (site.parseDate(q.dob) === null) throw new BadEntry(`Please check: ${who}date of birth.`);
    if (!(weight >= 10 && weight <= 200)) throw new BadEntry(`Please check: ${who}weight.`);
    const sex = need(['Male', 'Female'].find(s => s === q.sex), who + 'gender');
    const campOnly = kind === 'camp', camp = campOnly ? q.camp !== false : q.camp === true;
    if (camp && site.campProblem(q.dob, grade)) throw new BadEntry(`Player ${i + 1}, training camp: ${site.campProblem(q.dob, grade)}`);
    const wanted = !campOnly && Array.isArray(q.events) ? q.events : [], allowed = site.eventsFor(q.dob, grade);
    if ((!wanted.length && !campOnly) || wanted.length > site.MAX_EVENTS || wanted.some(n => !allowed.some(a => a.name === n))) {
      throw new BadEntry(`Player ${i + 1}: choose 1 to ${site.MAX_EVENTS} events that fit their age and grade${allowed.length ? ` (${allowed.map(a => a.name).join(', ')})` : ', but none do'}.`);
    }
    const events = allowed.filter(a => wanted.includes(a.name)).map(a => ({ name: a.name, weight: site.weightFor(a, sex, weight) }));
    if (events.some(x => !x.weight)) throw new BadEntry(`Player ${i + 1} is under the minimum weight for this event.`);
    return {
      firstName: need(text(q.firstName), who + 'first name'), lastName: need(text(q.lastName), who + 'last name'),
      sex, dob: q.dob, weight, grade,
      licenceBody: need(site.LICENCES.find(l => l === q.licenceBody), who + 'licensing body'),
      licenceNumber: need(text(q.licenceNumber, 40), who + 'licence number'),
      licenceExpiry: need(site.parseDate(q.licenceExpiry) !== null && q.licenceExpiry, who + 'licence expiry date'),
      ageAtEvent: site.ageOnDay(q.dob), events, camp,
    };
  });
  if (kind === 'camp' && !players.some(p => p.camp)) throw new BadEntry('Please choose at least one player for the camp.');
  return { contact, coach, spectators, players };
};

// Finds the players on an earlier entry, so they can be added to the camp without typing everything again.
// Needs the reference and the email address used on that entry. Returns null if they do not match.
const samePerson = (a, b) => a.dob === b.dob && `${a.firstName} ${a.lastName}`.toLowerCase() === `${b.firstName} ${b.lastName}`.toLowerCase();
export const findForCamp = async (reference, email) => {
  const ref = text(reference, 20).toUpperCase().replace(/^(WEO)?[\s-]*/, 'WEO-'), mail = text(email, 200).toLowerCase(), all = await allEntries();
  const source = mail && all.find(e => e.reference === ref && e.contact.email.toLowerCase() === mail && e.status !== 'cancelled' && e.players.length);
  if (!source) return null;
  const going = all.filter(e => e.status === 'paid').flatMap(e => e.players).filter(p => p.camp);
  return { source, players: source.players.map(p => ({ player: p, problem: going.some(g => samePerson(g, p)) ? 'Already booked on the camp.' : site.campProblem(p.dob, p.grade) })) };
};
// Builds a camp booking from an earlier entry. "picked" holds the positions of the players chosen.
export const campFromEntry = async ({ reference, email, picked }) => {
  const found = await findForCamp(reference, email);
  if (!found) throw new BadEntry('We could not find an entry with that reference and email address.');
  const chosen = found.players.filter((x, i) => Array.isArray(picked) && picked.includes(i));
  if (!chosen.length) throw new BadEntry('Please choose at least one player for the camp.');
  for (const c of chosen) if (c.problem) throw new BadEntry(`${c.player.firstName} ${c.player.lastName}: ${c.problem}`);
  return { contact: found.source.contact, coach: null, spectators: { adults: 0, children: 0 }, addedTo: found.source.reference, players: chosen.map(c => ({ ...c.player, events: [], camp: true })) };
};

// Free player codes: each one in FREE_PLAYER_CODES takes the price of one single entry off.
// The same code can be used on any number of entries, but only once on each form.
export const tidyCode = code => text(code, 60).toUpperCase();
export const codeIsFree = code => !!tidyCode(code) && (process.env.FREE_PLAYER_CODES || '').split(',').map(tidyCode).includes(tidyCode(code));
// Works out every fee at the price on entry.priceDay. An unpaid entry moves to today's price when it is
// paid for, so an entry left unpaid past the early bird date does not keep the early bird price.
export const price = (entry, day = entry.priceDay) => {
  entry.priceDay = day;
  for (const p of entry.players) { p.feeGBP = site.feeFor(p.events.length, day); p.campGBP = p.camp ? site.CAMP_FEE : 0; }
  entry.ticketsGBP = entry.spectators.adults * site.ADULT_TICKET;
  entry.discountGBP = entry.freePlayerCode ? site.feeFor(1, day) : 0;
  entry.totalGBP = entry.players.reduce((sum, p) => sum + p.feeGBP + p.campGBP, 0) - entry.discountGBP + entry.ticketsGBP;
  return entry;
};
export const isClosed = kind => (kind === 'tickets' ? site.ticketsClosed() : kind === 'camp' ? site.campClosed() : site.entriesClosed());
export const closedText = kind => ({ tickets: 'Ticket sales have closed', camp: 'Camp bookings have closed' }[kind] || 'Entries are now closed');
export const codesInUse = () => !!process.env.FREE_PLAYER_CODES?.trim();

export const newIds = () => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return { entryId: randomBytes(16).toString('hex'), reference: 'WEO-' + [...randomBytes(6)].map(n => chars[n % chars.length]).join('') };
};
export const markPaid = (entry, amount, via) => Object.assign(entry, { status: 'paid', paidAt: new Date().toISOString(), amountPaidGBP: amount, confirmedVia: via });
