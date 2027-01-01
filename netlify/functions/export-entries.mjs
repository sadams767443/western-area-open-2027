import ExcelJS from 'exceljs';
import site from '../../public/site.js';
import { allEntries, refuseAdmin } from '../lib/entries.mjs';

const COLUMNS = [
  ['Reference', 14, e => e.reference], ['Status', 11, e => e.status], ['Submitted', 18, e => new Date(e.createdAt)],
  ['First name', 16, (e, p) => p.firstName], ['Last name', 18, (e, p) => p.lastName], ['Event', 18, (e, p, i, v) => v.name], ['Contest day', 14, (e, p, i, v) => site.EVENTS.find(x => x.name === v.name)?.day],
  ['Gender', 9, (e, p) => p.sex], ['Weight category', 17, (e, p, i, v) => v.weight], ['Weight (kg)', 13, (e, p) => p.weight],
  ['Date of birth', 14, (e, p) => new Date(p.dob)], ['Age on day', 12, (e, p) => p.ageAtEvent], ['Grade', 22, (e, p) => p.grade],
  ['Events entered', 15, (e, p) => p.events.length], ['Training camp', 14, (e, p) => (p.camp ? 'Yes' : '')], ['Club', 24, e => e.contact.club], ['County or region', 18, e => e.contact.county], ['Country', 18, e => e.contact.country], ['Club coach', 20, e => e.contact.clubCoach],
  ['Licensing body', 24, (e, p) => p.licenceBody], ['Licence no.', 15, (e, p) => p.licenceNumber], ['Licence expiry', 15, (e, p) => new Date(p.licenceExpiry)],
  ['Contact name', 22, e => e.contact.name], ['Contact number', 16, e => e.contact.phone], ['Contact email', 28, e => e.contact.email],
  ['Support needed', 34, e => e.contact.supportRequest], ['Spectators', 24, (e, p, i) => (i ? '' : site.ticketsText(e.spectators))],
  ['Matside coach', 20, (e, p, i) => (i ? '' : e.coach?.name)], ['Coach licence', 15, (e, p, i) => (i ? '' : e.coach?.licenceNumber)],
  ['Coach club', 22, (e, p, i) => (i ? '' : e.coach?.club)], ['Coach number', 16, (e, p, i) => (i ? '' : e.coach?.phone)],
  ['Free player code', 18, (e, p, i) => (i ? '' : e.freePlayerCode)],
  ['Entry total (£)', 15, (e, p, i) => (i ? '' : e.totalGBP)], ['Entry paid (£)', 15, (e, p, i) => (i || e.status !== 'paid' ? '' : e.amountPaidGBP)],
];

// One row for each event a player enters, so it can be filtered by event for the draw. Totals, spectators and coaches are on the first row of each entry, so the columns add up.
// Everyone with a paid place on the training camp, by surname
const CAMP = [
  ['First name', 16, (e, p) => p.firstName], ['Last name', 18, (e, p) => p.lastName], ['Reference', 14, e => e.reference], ['Booked', 20, e => (e.kind === 'camp' ? 'Separately' + (e.addedTo ? `, ${e.addedTo}` : '') : 'With entry')],
  ['Gender', 9, (e, p) => p.sex], ['Date of birth', 14, (e, p) => new Date(p.dob)], ['Weight (kg)', 13, (e, p) => p.weight], ['Grade', 20, (e, p) => p.grade],
  ['Club', 24, e => e.contact.club], ['Country', 18, e => e.contact.country], ['Licensing body', 24, (e, p) => p.licenceBody], ['Licence no.', 15, (e, p) => p.licenceNumber], ['Licence expiry', 15, (e, p) => new Date(p.licenceExpiry)],
  ['Contact name', 22, e => e.contact.name], ['Contact number', 16, e => e.contact.phone], ['Contact email', 28, e => e.contact.email], ['Support needed', 30, e => e.contact.supportRequest],
  ['Camp fee (£)', 13, (e, p) => p.campGBP], ['Mon', 8, () => ''], ['Tue', 8, () => ''],
];
// The door list: everyone with paid spectator tickets, by surname
const DOOR = [
  ['Name', 26, e => e.contact.name], ['Reference', 14, e => e.reference], ['Adults', 9, e => e.spectators.adults], ['Under 16', 10, e => e.spectators.children],
  ['Club', 24, e => e.contact.club], ['Tickets (£)', 12, e => e.ticketsGBP], ['Email', 30, e => e.contact.email], ['Sat', 8, () => ''], ['Sun', 8, () => ''],
];
const surname = e => e.contact.name.split(' ').at(-1).toLowerCase();

export default async req => {
  const refused = refuseAdmin(req);
  if (refused) return refused;
  const book = new ExcelJS.Workbook(), sheet = book.addWorksheet('Entries', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = COLUMNS.map(([header, width]) => ({ header, width }));
  sheet.getRow(1).font = { bold: true };
  const all = await allEntries();
  for (const e of all) e.players.flatMap(p => p.events.map(v => [p, v])).forEach(([p, v], i) => sheet.addRow(COLUMNS.map(c => c[2](e, p, i, v) ?? '')));
  ['Submitted', 'Date of birth', 'Licence expiry'].forEach(h => { sheet.getColumn(COLUMNS.findIndex(c => c[0] === h) + 1).numFmt = h === 'Submitted' ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy'; });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };
  const door = book.addWorksheet('Spectators', { views: [{ state: 'frozen', ySplit: 1 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToHeight: 0 } });
  door.columns = DOOR.map(([header, width]) => ({ header, width }));
  door.getRow(1).font = { bold: true };
  const paid = all.filter(e => e.status === 'paid' && site.ticketsText(e.spectators)).sort((a, b) => surname(a).localeCompare(surname(b)));
  for (const e of paid) door.addRow(DOOR.map(c => c[2](e) ?? ''));
  const camp = book.addWorksheet('Training camp', { views: [{ state: 'frozen', ySplit: 1 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToHeight: 0 } });
  camp.columns = CAMP.map(([header, width]) => ({ header, width }));
  camp.getRow(1).font = { bold: true };
  const going = all.filter(e => e.status === 'paid').flatMap(e => e.players.filter(p => p.camp).map(p => [e, p])).sort((a, b) => a[1].lastName.localeCompare(b[1].lastName));
  for (const [e, p] of going) camp.addRow(CAMP.map(c => c[2](e, p) ?? ''));
  ['Date of birth', 'Licence expiry'].forEach(h => { camp.getColumn(CAMP.findIndex(c => c[0] === h) + 1).numFmt = 'dd/mm/yyyy'; });
  return new Response(await book.xlsx.writeBuffer(), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Cache-Control': 'no-store' } });
};
