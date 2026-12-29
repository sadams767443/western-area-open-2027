/* Event settings and rules, shared by the web pages and the server functions.
   Change a fee, date or category here and the entry form follows. The dates, fees
   and categories written in the .html pages are ordinary text, so edit those too. */

// Set to true to close entries early, for example when the event is full.
const CLOSE_ENTRIES_NOW = false;

const EVENT_NAME = 'West of England International Open 2027';
const EVENT_DAY = Date.UTC(2027, 6, 17);       // Saturday 17 July 2027, the first day (months count from 0)
const LAST_DAY = Date.UTC(2027, 6, 18);        // Sunday 18 July 2027
const LAST_ENTRY_DAY = Date.UTC(2027, 6, 1);   // Thursday 1 July 2027
const LAST_EARLY_DAY = Date.UTC(2027, 4, 21);  // Friday 21 May 2027
const FEES = { early: [35, 55, 75], standard: [39, 55, 75] }; // one, two or three events for the same player
const ADULT_TICKET = 5; // for spectators aged 16 and over, covering both days. Accompanied under-16s are free
const MAX_EVENTS = 3, DAY = 864e5;

// Who can enter each event, and the upper limit in kg of each weight category. Anyone heavier than the
// last limit is in the "over" category. "from" and "to" are birth years. Ages are on Saturday 17 July 2027.
const SENIOR = { Male: [60, 66, 73, 81, 90, 100], Female: [48, 52, 57, 63, 70, 78] };
const EVENTS = [
  { name: 'Minors', level: 'Level 2', day: 'Sat 17 July', from: 2015, to: 2019, minAge: 8, minKg: { Male: 24, Female: 25 }, Male: [27, 30, 34, 38, 42, 46, 50, 55], Female: [28, 32, 36, 40, 44, 48, 52] },
  { name: 'Pre-Cadets', level: 'Level 3', day: 'Sun 18 July', from: 2013, to: 2014, Male: [34, 38, 42, 46, 50, 55, 60, 66, 73], Female: [32, 36, 40, 44, 48, 52, 57, 63, 70] },
  { name: 'Cadets', level: 'Level 4', day: 'Sun 18 July', from: 2010, to: 2012, Male: [42, 46, 50, 55, 60, 66, 73, 81, 90], Female: [40, 44, 48, 52, 57, 63, 70] },
  { name: 'Juniors', level: 'Level 4 Ranking', day: 'Sun 18 July', from: 2007, to: 2012, Male: [55, 60, 66, 73, 81, 90, 100], Female: [44, 48, 52, 57, 63, 70, 78] },
  { name: 'Seniors Level 4', level: 'Ranking', day: 'Sat 17 July', minAge: 14, grades: /^([12](nd|st) kyu|.* dan)/, ...SENIOR },
  { name: 'Seniors Level 3', level: '5th to 2nd kyu', day: 'Sat 17 July', minAge: 14, grades: /^[2-5](nd|rd|th) kyu/, ...SENIOR },
  { name: 'Veterans', level: 'Level 3', day: 'Sat 17 July', minAge: 30, Male: [66, 73, 81, 90, 100], Female: [52, 57, 63, 70, 78] },
];
const LICENCES = ['British Judo Association', 'BJA-affiliated body', 'Overseas federation'];

// Today's date in the UK, whatever the time zone of the visitor or server
const ukToday = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day);
};
const entriesClosed = () => CLOSE_ENTRIES_NOW || ukToday() > LAST_ENTRY_DAY;

// Online spectator tickets end the night before the event, because the price goes up on the day
const ticketsClosed = () => ukToday() >= EVENT_DAY;
// For example "2 adults, 1 child under 16", or "" if there are none
const ticketsText = ({ adults, children }) => [
  adults && `${adults} ${adults === 1 ? 'adult' : 'adults'}`, children && `${children} ${children === 1 ? 'child' : 'children'} under 16`,
].filter(Boolean).join(', ');

// The price for one player entering this many events, on a given day
const feeFor = (events, day) => (day <= LAST_EARLY_DAY ? FEES.early : FEES.standard)[events - 1] || 0;

// Turns "2016-04-30" into a time, or null if it is not a real date
const parseDate = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  const t = Date.UTC(+m[1], m[2] - 1, +m[3]);
  return new Date(t).toISOString().slice(0, 10) === s ? t : null;
};
const ageOnDay = dob => {
  const t = parseDate(dob);
  if (t === null) return null;
  const b = new Date(t), e = new Date(EVENT_DAY);
  let age = e.getUTCFullYear() - b.getUTCFullYear();
  if (e.getUTCMonth() < b.getUTCMonth() || (e.getUTCMonth() === b.getUTCMonth() && e.getUTCDate() < b.getUTCDate())) age--;
  return age;
};
// Every event a player may enter. Leave out the grade to go by age alone.
const eventsFor = (dob, grade) => {
  const age = ageOnDay(dob), y = +(dob || '').slice(0, 4);
  if (age === null) return [];
  return EVENTS.filter(e => (!e.from || (y >= e.from && y <= e.to)) && age >= (e.minAge || 0) && (!grade || !e.grades || e.grades.test(grade)));
};
// For example "U38 kg", or null if the player is under the minimum weight
const weightFor = (event, sex, kg) => {
  if (kg < (event.minKg?.[sex] || 0)) return null;
  const limits = event[sex], top = limits.find(l => kg <= l);
  return top ? `U${top} kg` : `O${limits.at(-1)} kg`;
};
// For example "Cadets U55 kg + Seniors Level 3 U60 kg"
const eventsText = player => player.events.map(e => `${e.name} ${e.weight}`).join(' + ');

if (typeof module !== 'undefined') module.exports = { EVENT_NAME, EVENT_DAY, EVENTS, MAX_EVENTS, LICENCES, ADULT_TICKET, ukToday, entriesClosed, ticketsClosed, ticketsText, feeFor, parseDate, ageOnDay, eventsFor, weightFor, eventsText };
