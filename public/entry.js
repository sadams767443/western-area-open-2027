{
const $ = i => document.getElementById(i), box = $('players');
const get = (p, n) => p.querySelector(`[data-f=${n}]`);
const val = (p, n) => get(p, n).value.trim().replace(/\s+/g, ' ');
const all = () => [...box.children];

// Joins three date boxes into "2016-04-30". Empty until all three are chosen.
const readDate = (p, n) => {
  const [d, m, y] = ['D', 'M', 'Y'].map(k => val(p, n + k));
  return d && m && y ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : '';
};
const kg = p => +val(p, 'weight').replace(',', '.').replace(/\s*kg$/i, '');
const weightOk = w => w >= 10 && w <= 200;
const picked = p => [...p.querySelectorAll('.events input:checked')].map(x => x.value);
const check = p => {
  const dob = readDate(p, 'dob'), age = ageOnDay(dob), sex = val(p, 'gender'), w = kg(p), grade = val(p, 'grade');
  if (!dob) return { msg: 'Enter date of birth, gender, weight and grade to see the events.' };
  if (age === null) return { msg: 'That date of birth is not a real date.', bad: true };
  const byAge = eventsFor(dob);
  if (!byAge.length) return { msg: `Aged ${age} on 17 July 2027. Players must be at least 8 on the day, so this player cannot be entered.`, bad: true };
  if (!sex || !weightOk(w) || !grade) return { msg: 'Add gender, weight and grade to see the events.' };
  if (age < KYU_AGE && /kyu/.test(grade)) return { msg: 'Players must be aged 14 or over on 17 July 2027 to have a kyu grade. Please check the grade and date of birth.', bad: true };
  const open = eventsFor(dob, grade);
  // Says why an event that fits their age is not on the list
  const words = list => list.map(e => `${e.name} (${e.needs})`).join(', ');
  if (!open.length) return { msg: `This grade does not fit the events for their age: ${words(byAge)}. Please check the grade and date of birth.`, bad: true };
  const events = open.map(e => ({ name: e.name, level: e.level, day: e.day, weight: weightFor(e, sex, w) }));
  if (events.some(e => !e.weight)) return { msg: `The minimum weight for ${sex === 'Male' ? 'boys is 24' : 'girls is 25'}kg, so this player cannot be entered.`, bad: true };
  const missing = words(byAge.filter(e => e.from && !open.includes(e))); // their own age groups, not Seniors
  return { msg: '', events, note: missing && ` Not available at this grade: ${missing}.` };
};
// Shows a tick box for each event the player can enter, keeping any already ticked
const drawEvents = (p, events = [], note) => {
  const set = p.querySelector('.events'), key = JSON.stringify(events);
  set.hidden = !events.length; set.querySelector('.hint').hidden = events.length < 2;
  if (set.dataset.key === key) return;
  const had = picked(p); set.dataset.key = key;
  set.querySelectorAll('.check').forEach(x => x.remove());
  for (const e of events) {
    const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span'), name = document.createElement('strong');
    label.className = 'check'; input.type = 'checkbox'; input.value = e.name; input.checked = (events.length === 1 && !note) || had.includes(e.name);
    name.textContent = `${e.name}, ${e.weight}`; text.append(name, ` ${e.day}. ${e.level}.`); label.append(input, text); set.append(label);
  }
};
// Whether a player can come to the camp, and if not, why
const campFor = p => {
  const dob = readDate(p, 'dob'), grade = val(p, 'grade');
  return dob && grade ? campProblem(dob, grade) : 'Add their date of birth and grade first.';
};
const inCamp = p => !!p.dataset.camp && !campFor(p);
const nameOf = (p, i) => `${val(p, 'first')} ${val(p, 'last')}`.trim() || `Player ${i + 1}`;
// Shows one camp tick box for each player. Redrawn only when a name or reason changes.
const drawCamp = () => {
  const key = JSON.stringify(all().map((p, i) => [nameOf(p, i), campFor(p)]));
  if ($('camplist').dataset.key === key) return;
  $('camplist').dataset.key = key;
  $('camplist').replaceChildren(...all().map((p, i) => {
    const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span'), name = document.createElement('strong'), why = campFor(p);
    label.className = 'check'; input.type = 'checkbox'; input.disabled = !!why; input.checked = inCamp(p);
    input.onchange = () => { if (input.checked) p.dataset.camp = 'yes'; else delete p.dataset.camp; update(); };
    name.textContent = nameOf(p, i); text.append(name, why ? `. ${why}` : `, £${CAMP_FEE}`); label.append(input, text);
    return label;
  }));
};
const row = (a, b) => {
  const r = document.createElement('div'); r.className = 'row';
  for (const t of [a, b]) { const s = document.createElement('span'); s.textContent = t; r.append(s); }
  return r;
};
const update = () => {
  let due = 0, fees = 0; $('sum').replaceChildren();
  all().forEach((p, i) => {
    const c = check(p), a = p.querySelector('.age'), exp = parseDate(readDate(p, 'exp'));
    drawEvents(p, c.events, c.note);
    const names = c.events ? picked(p) : [], ok = names.length > 0 && names.length <= MAX_EVENTS, fee = ok ? feeFor(names.length, ukToday()) : 0;
    let msg = c.msg || (ok ? `${names.length === 1 ? 'One event' : names.length === 2 ? 'Two events' : 'Three events'}: £${fee}. Weight categories are confirmed at weigh-in.` : names.length ? 'Please choose no more than three events.' : 'Tick at least one event.') + (c.note || '');
    if (exp !== null && exp < LAST_DAY) msg += ' The licence runs out before the event, so please renew it in time and bring the new one.';
    if (val(p, 'body') === 'Overseas federation') msg += ' Overseas players must bring a letter of authority or licence from their governing body, and proof of personal liability and medical insurance.';
    if (a.textContent !== msg) a.textContent = msg;
    a.className = 'age' + (ok ? ' ok' : c.bad || names.length ? ' bad' : '');
    p.querySelector('h2').textContent = `Player ${i + 1}`;
    p.querySelector('.rm').hidden = all().length === 1;
    p.querySelector('.rm').setAttribute('aria-label', `Remove player ${i + 1}`);
    const name = nameOf(p, i);
    $('sum').append(row(ok ? `${name}: ${eventsText({ events: c.events.filter(e => names.includes(e.name)) })}` : name, ok ? `£${fee}` : '–'));
    due += fee; fees += fee;
    if (inCamp(p)) { $('sum').append(row(`${name}: Training camp`, `£${CAMP_FEE}`)); due += CAMP_FEE; }
  });
  drawCamp();
  const off = freeCode && fees ? feeFor(1, ukToday()) : 0;
  if (off) $('sum').append(row('Free player code', `-£${off}`));
  const seats = { adults: +$('adults').value, children: +$('children').value }, seatsOk = $('adults').checkValidity() && $('children').checkValidity();
  const seatsDue = seatsOk ? seats.adults * ADULT_TICKET : 0;
  if (seatsOk && ticketsText(seats)) $('sum').append(row(`Spectators: ${ticketsText(seats)}`, seatsDue ? `£${seatsDue}` : 'Free'));
  $('total').textContent = `£${due - off + seatsDue}`;
  if (!$('send').disabled) label();
};
let freeCode = '';   // set once the server has accepted a code
// Asks the server whether entries can be taken. The answer is no until Stripe is set up.
let live = false;
const checkLive = async () => {
  try {
    const r = await fetch('/.netlify/functions/save-entry'), d = await r.json();
    live = r.ok && d.payments === true;
    $('codebox').hidden = !d.codes;
    if (d.open === false) showClosed();
  } catch { live = false; }
  $('preview').hidden = live;
  return live;
};
const label = () => { $('send').textContent = $('total').textContent === '£0' && freeCode ? 'Send entry' : 'Continue to payment'; };
const applyCode = async () => {
  const code = $('free_code').value.trim();
  freeCode = '';
  if (!code) { $('fmsg').textContent = ''; update(); return true; }
  $('fmsg').textContent = 'Checking';
  if (!live && !(await checkLive())) { $('fmsg').textContent = 'Codes can be used once online entry opens.'; return false; }
  try {
    const { valid } = await post('apply-discount', { code });
    if ($('free_code').value.trim() !== code) return false;
    freeCode = valid ? code : ''; $('fmsg').textContent = valid ? 'Code applied.' : 'That code is not valid.';
  } catch { $('fmsg').textContent = 'We could not check that code. Please try again.'; }
  update(); return !!freeCode;
};
const add = focus => {
  box.append($('tpl').content.cloneNode(true)); update();
  if (focus) get(box.lastElementChild, 'first').focus();
};
const problem = (els, msg) => {
  els.forEach(e => { e.classList.add('bad-field'); e.setAttribute('aria-invalid', 'true'); });
  $('err').textContent = msg; $('err').hidden = false; els[0]?.focus();
};
const clear = e => { e.classList.remove('bad-field'); e.removeAttribute('aria-invalid'); };
const post = async (name, body) => {
  const r = await fetch('/.netlify/functions/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'We could not reach the entry system.'), data);
  return data;
};
const showClosed = () => { $('form').hidden = true; $('intro').hidden = true; $('closed').hidden = false; $('title').textContent = 'Entries closed'; };
// Also closes the form for anyone who still has it open at the deadline
const checkClosed = () => { if (entriesClosed()) showClosed(); };
setInterval(checkClosed, 30000);

$('add').onclick = () => add(true);
box.addEventListener('click', e => { if (e.target.matches('.rm')) { e.target.closest('.player').remove(); update(); $('add').focus(); } });
$('form').addEventListener('input', e => {
  clear(e.target); $('err').hidden = true;
  if (e.target === $('free_code')) { freeCode = ''; $('fmsg').textContent = ''; }
  update();
});
$('apply').onclick = applyCode;
$('free_code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } });
$('acc').addEventListener('change', () => {
  const on = $('acc').checked;
  $('accbox').hidden = !on;
  document.querySelectorAll('[data-c]').forEach(x => { x.required = on; });
  if (on && !$('coach_club').value) $('coach_club').value = $('club').value;
});

$('form').addEventListener('submit', async e => {
  e.preventDefault(); $('err').hidden = true;
  const form = $('form');
  form.querySelectorAll('.bad-field').forEach(clear);
  if (entriesClosed()) return showClosed();
  const empty = [...form.querySelectorAll('[required]')].filter(x => x.type === 'checkbox' ? !x.checked : !x.value.trim());
  if (empty.length) return problem(empty, 'Please complete the boxes marked in red, including the agreement tick box at the end.');
  if (!$('email').checkValidity()) return problem([$('email')], 'Please check the email address.');
  for (const i of ['adults', 'children']) if (!$(i).checkValidity()) return problem([$(i)], 'Please enter the number of spectators as a whole number from 0 to 100.');
  const players = [];
  for (const [i, p] of all().entries()) {
    const c = check(p), weight = kg(p), exp = readDate(p, 'exp');
    if (!weightOk(weight)) return problem([get(p, 'weight')], `Player ${i + 1}: please enter the weight in kilograms, for example 32.5.`);
    if (c.msg) return problem([get(p, 'dobD')], `Player ${i + 1}: ${c.msg}`);
    const names = picked(p);
    if (!names.length || names.length > MAX_EVENTS) { problem([], `Player ${i + 1}: please tick between one and three events.`); p.querySelector('.events input').focus(); return; }
    if (parseDate(exp) === null) return problem([get(p, 'expD')], `Player ${i + 1}: that licence expiry date is not a real date.`);
    players.push({ firstName: val(p, 'first'), lastName: val(p, 'last'), sex: val(p, 'gender'), dob: readDate(p, 'dob'), weight, grade: val(p, 'grade'), events: names, camp: inCamp(p), licenceBody: val(p, 'body'), licenceNumber: val(p, 'licence'), licenceExpiry: exp });
  }
  $('send').disabled = true; $('send').textContent = 'Sending';
  if (!live && !(await checkLive())) {
    $('send').disabled = false; label();
    return problem([], 'The form is complete, but online entry is not open yet, so nothing has been sent.');
  }
  let entryId;
  try {
    if (!freeCode && !(await applyCode())) throw new Error('Please correct the free player code, or clear the box.');
    const v = i => $(i).value.trim();
    let total;
    ({ entryId, total } = await post('save-entry', {
      contact: { name: v('contact_name'), club: v('club'), county: v('county'), country: v('country'), clubCoach: v('club_coach'), phone: v('phone'), email: v('email'), supportRequest: v('support') },
      coach: $('acc').checked ? { name: v('coach_name'), licenceNumber: v('coach_licence'), club: v('coach_club'), phone: v('coach_phone') } : null,
      spectators: { adults: +$('adults').value, children: +$('children').value },
      players, freePlayerCode: freeCode, website: v('website'),
    }));
    // A free player on their own leaves nothing to pay, so skip the payment page
    if (total === 0) { location.href = `/thankyou.html?entry_id=${entryId}`; return; }
    location.href = (await post('create-stripe-checkout', { entryId })).url;
  } catch (err) {
    if (err.closed) return showClosed();
    // The entry is already saved, so show its page, which has a button to try paying again
    if (entryId) { location.href = `/thankyou.html?entry_id=${entryId}`; return; }
    problem([], `${err.message} Your entry has not been sent. If you need help, email events@wajudo.org.uk.`);
    $('send').disabled = false; label();
  }
});
// Coming back from the payment page with the browser's Back button
addEventListener('pageshow', () => { $('send').disabled = false; label(); checkClosed(); });
add(false);
checkLive();
checkClosed();
}
