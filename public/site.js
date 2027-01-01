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
const CAMP_FEE = 20; // for each player, covering both days of the training camp
const CAMP_DAY = Date.UTC(2027, 6, 19);        // Monday 19 July 2027
const KYU_AGE = 14; // nobody younger than this on 17 July 2027 can hold a kyu grade
const MAX_EVENTS = 3, DAY = 864e5;

// Who can enter each event, and the upper limit in kg of each weight category. Anyone heavier than the
// last limit is in the "over" category. "grades" matches the grades on the form, and "needs" says the same in words. "from" and "to" are birth years. Ages are on Saturday 17 July 2027.
const SENIOR = { Male: [60, 66, 73, 81, 90, 100], Female: [48, 52, 57, 63, 70, 78] };
const EVENTS = [
  { name: 'Minors', level: 'Level 2', day: 'Sat 17 July', from: 2015, to: 2019, minAge: 8, grades: /^([4-9]|1\d)th mon/, needs: '4th mon or higher, mon grades only', minKg: { Male: 24, Female: 25 }, Male: [27, 30, 34, 38, 42, 46, 50, 55], Female: [28, 32, 36, 40, 44, 48, 52] },
  { name: 'Pre-Cadets', level: 'Level 3', day: 'Sun 18 July', from: 2013, to: 2014, grades: /^(([6-9]|1\d)th mon|[1-5](st|nd|rd|th) kyu)/, needs: '6th mon or higher, or 5th kyu or higher if aged 14, no dan grades', Male: [34, 38, 42, 46, 50, 55, 60, 66, 73], Female: [32, 36, 40, 44, 48, 52, 57, 63, 70] },
  { name: 'Cadets', level: 'Level 4', day: 'Sun 18 July', from: 2010, to: 2012, grades: /^(1\dth mon|[123](st|nd|rd) kyu|1st dan)/, needs: '10th mon or 3rd kyu, up to 1st dan', Male: [42, 46, 50, 55, 60, 66, 73, 81, 90], Female: [40, 44, 48, 52, 57, 63, 70] },
  { name: 'Juniors', level: 'Level 4 Ranking', day: 'Sun 18 July', from: 2007, to: 2012, grades: /^(1\dth mon|[123](st|nd|rd) kyu|.* dan)/, needs: '10th mon or 3rd kyu, or higher', Male: [55, 60, 66, 73, 81, 90, 100], Female: [44, 48, 52, 57, 63, 70, 78] },
  { name: 'Seniors Level 4', level: 'Ranking', day: 'Sat 17 July', minAge: 14, grades: /^([123](st|nd|rd) kyu|.* dan)/, needs: '3rd kyu or higher', ...SENIOR },
  { name: 'Seniors Level 3', level: '5th to 2nd kyu', day: 'Sat 17 July', minAge: 14, grades: /^[2-5](nd|rd|th) kyu/, needs: '5th to 2nd kyu', ...SENIOR },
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
// Camp bookings close on the same day as entries
const campClosed = () => ukToday() > LAST_ENTRY_DAY;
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
const ageOnDay = (dob, day = EVENT_DAY) => {
  const t = parseDate(dob);
  if (t === null) return null;
  const b = new Date(t), e = new Date(day);
  let age = e.getUTCFullYear() - b.getUTCFullYear();
  if (e.getUTCMonth() < b.getUTCMonth() || (e.getUTCMonth() === b.getUTCMonth() && e.getUTCDate() < b.getUTCDate())) age--;
  return age;
};
// Every event a player may enter. Leave out the grade to go by age alone.
const eventsFor = (dob, grade) => {
  const age = ageOnDay(dob), y = +(dob || '').slice(0, 4);
  if (age === null || (age < KYU_AGE && /kyu/.test(grade))) return [];
  return EVENTS.filter(e => (!e.from || (y >= e.from && y <= e.to)) && age >= (e.minAge || 0) && (!grade || !e.grades || e.grades.test(grade)));
};
// For example "U38 kg", or null if the player is under the minimum weight
const weightFor = (event, sex, kg) => {
  if (kg < (event.minKg?.[sex] || 0)) return null;
  const limits = event[sex], top = limits.find(l => kg <= l);
  return top ? `U${top} kg` : `O${limits.at(-1)} kg`;
};
// For example "Cadets U55 kg + Seniors Level 3 U60 kg + Training camp"
const eventsText = player => [...player.events.map(e => `${e.name} ${e.weight}`), ...(player.camp ? ['Training camp'] : [])].join(' + ');
// Why a player cannot come to the camp, or "" if they can. Players must be 11 or over. Minors need 4th mon
// and Pre-Cadets need 4th mon, or 5th kyu if aged 14, and neither can hold a dan grade yet. Everyone older needs 10th mon or 3rd kyu.
const campProblem = (dob, grade) => {
  const age = ageOnDay(dob, CAMP_DAY), [, n, type] = /^(\d+)\w\w (mon|kyu|dan)/.exec(grade) || [], year = +(dob || '').slice(0, 4), young = year >= 2013, minor = year >= 2015;
  if (age === null) return 'Please check the date of birth.';
  if (type === 'kyu' && ageOnDay(dob) < KYU_AGE) return 'Players must be aged 14 or over to have a kyu grade.';
  if (age < 11) return 'Players must be aged 11 or over for the camp.';
  if ((type === 'mon' && n >= (young ? 4 : 10)) || (!young && type === 'dan') || (!minor && type === 'kyu' && n <= (young ? 5 : 3))) return '';
  return `The minimum grade for the camp is ${minor ? '4th mon, and it must be a mon grade,' : young ? '4th mon, or 5th kyu if aged 14, and dan grades are not accepted,' : year >= 2010 ? '10th mon or 3rd kyu' : '3rd kyu'} at this age.`;
};

if (typeof module !== 'undefined') module.exports = { EVENT_NAME, EVENT_DAY, EVENTS, MAX_EVENTS, LICENCES, ADULT_TICKET, CAMP_FEE, campClosed, campProblem, ukToday, entriesClosed, ticketsClosed, ticketsText, feeFor, parseDate, ageOnDay, eventsFor, weightFor, eventsText };
