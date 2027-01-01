import site from '../../public/site.js';
import { claimOnce, releaseClaim, saveEntry } from './entries.mjs';

// Where new entry notices go. Set ORGANISER_EMAIL in Netlify to change it.
const ORGANISER = process.env.ORGANISER_EMAIL || 'events@wajudo.org.uk';

// Added to the customer email when anyone is booked on the camp
const CAMP_NOTE = '\nTraining camp: Monday 19 and Tuesday 20 July 2027, 9 to 11am and 2 to 4pm each day, at the Sports Training Village, University of Bath. Any questions about the camp? Email Adam Hall at aah23@bath.ac.uk';

const NEEDED = ['PUBLIC_KEY', 'PRIVATE_KEY', 'SERVICE_ID', 'ENTRANT_TEMPLATE', 'ORGANISER_TEMPLATE'];
export const missingSettings = () => NEEDED.map(k => 'EMAILJS_' + k).filter(k => !process.env[k]);
export const emailsReady = () => !missingSettings().length;

// Sends both emails once, through EmailJS, after an entry is paid. Does nothing until EmailJS is set up,
// and a failed email never stops an entry. If one fails, the reason is kept in entry.emailProblem for the
// admin page. "again" sends both even if they have gone before.
export const sendEmails = async (entry, again = false) => {
  const e = process.env;
  if (entry.status !== 'paid' || (entry.emailedAt && !again) || !emailsReady()) return;
  if (again) await releaseClaim(entry.entryId);
  // Stripe and the thank-you page can both report a payment at the same moment
  if (!(await claimOnce(entry.entryId))) return;
  const p = entry.contact, c = entry.coach, tickets = site.ticketsText(entry.spectators), only = entry.kind === 'tickets', camp = entry.players.some(x => x.camp);
  const playerLines = entry.players.map(x => `${x.firstName} ${x.lastName}: ${x.sex}, ${site.eventsText(x)} (${x.weight}kg, ${x.grade})`).join('\n');
  const params = {
    event_name: site.EVENT_NAME, entry_id: entry.reference, parent_name: p.name, parent_email: p.email, parent_phone: p.phone,
    club: p.club || '', player_count: entry.players.length, total_paid: `£${entry.totalGBP.toFixed(2)}`,
    player_lines: playerLines || 'None', county: p.county || '', country: p.country || '', club_coach: p.clubCoach || 'Not given',
    // These three read properly for both an entry and a ticket-only order, so one template does both
    confirmation_title: only ? 'Your spectator tickets' : entry.kind === 'camp' ? 'Your training camp place is booked' : 'Your entry is confirmed',
    order_lines: [playerLines, tickets && `Spectator tickets: ${tickets}`, camp && CAMP_NOTE].filter(Boolean).join('\n'),
    ticket_note: tickets ? 'This email is your spectator ticket. Please show it at the door on the day, on your phone or printed. It covers both days.' : '',
    spectators: tickets || 'None',
    coach_request: c ? `${c.name}, licence ${c.licenceNumber}, ${c.club}, ${c.phone}` : 'None',
    payment_info: entry.amountPaidGBP === 0 ? 'Free entry, nothing to pay.' : 'Payment received. Thank you.',
  };
  // EmailJS accepts one email a second, so send one at a time and retry if it is busy
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const send = async (template_id, extra) => {
    for (let tries = 1; ; tries++) {
      const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id: e.EMAILJS_SERVICE_ID, template_id, user_id: e.EMAILJS_PUBLIC_KEY, accessToken: e.EMAILJS_PRIVATE_KEY, template_params: { ...params, ...extra } }),
      });
      if (r.ok) return true;
      if (r.status !== 429 || tries === 6) throw new Error(`EmailJS ${r.status}: ${await r.text()}`);
      await pause(700 + Math.random() * 900);
    }
  };
  const problems = [];
  const attempt = (who, ...email) => send(...email).catch(err => {
    console.error('Email not sent for', entry.reference, err.message);
    problems.push(`${who} email: ${err.message.slice(0, 300)}`);
    return false;
  });
  const sent = await attempt('Entrant', e.EMAILJS_ENTRANT_TEMPLATE, { to_email: p.email, support_request: p.supportRequest || 'None requested' });
  if (!sent) await releaseClaim(entry.entryId); // so it can be tried again from the admin page
  // Ticket-only orders are listed in admin and the spreadsheet, so the organiser is not emailed about each one
  if (!only) await pause(1100);
  if (!only) await attempt('Organiser', e.EMAILJS_ORGANISER_TEMPLATE, { to_email: ORGANISER, support_request: p.supportRequest ? 'Yes: see the admin page' : 'None requested' });
  if (sent) entry.emailedAt = new Date().toISOString();
  entry.emailProblem = problems.join(' ');
  await saveEntry(entry);
};
