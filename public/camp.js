{
const $ = i => document.getElementById(i), box = $('players'), v = i => $(i).value.trim();
const get = (p, n) => p.querySelector(`[data-f=${n}]`), val = (p, n) => get(p, n).value.trim().replace(/\s+/g, ' ');
const all = () => [...box.children], byRef = () => $('useref').checked;
const readDate = (p, n) => {
  const [d, m, y] = ['D', 'M', 'Y'].map(k => val(p, n + k));
  return d && m && y ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : '';
};
const kg = p => +val(p, 'weight').replace(',', '.').replace(/\s*kg$/i, '');
const post = async (name, body) => {
  const r = await fetch('/.netlify/functions/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'We could not reach the booking system. Please try again.'), data);
  return data;
};
const showClosed = () => { $('form').hidden = true; $('closed').hidden = false; $('title').textContent = 'Camp bookings closed'; };
const checkClosed = () => { if (campClosed()) showClosed(); };
// Whether the booking system can be reached and card payments are on
let live = false;
const checkLive = async () => {
  try { const r = await fetch('/.netlify/functions/save-entry'), d = await r.json(); live = r.ok && d.payments === true; } catch { live = false; }
  return live;
};
const row = (a, b) => {
  const r = document.createElement('div'); r.className = 'row';
  for (const t of [a, b]) { const s = document.createElement('span'); s.textContent = t; r.append(s); }
  return r;
};
// The reference and email that the players shown were found with, and their tick boxes
let found = null;
const ticked = () => (found ? [...$('found').querySelectorAll('input:checked')].map(x => +x.value) : []);
const forget = () => { found = null; $('found').replaceChildren(); $('findmsg').textContent = ''; };
const update = () => {
  $('byref').hidden = !byRef(); $('manual').hidden = byRef();
  const going = byRef() ? ticked().map(i => found.players[i].name) : [];
  all().forEach((p, i) => {
    const dob = readDate(p, 'dob'), grade = val(p, 'grade'), why = dob && grade ? campProblem(dob, grade) : null, a = p.querySelector('.age'), exp = parseDate(readDate(p, 'exp'));
    let msg = why === null ? 'Enter the date of birth and grade to check they can come.' : why || `£${CAMP_FEE} for both days.`;
    if (exp !== null && exp < CAMP_DAY + DAY) msg += ' The licence runs out before the end of the camp, so please renew it in time.';
    if (a.textContent !== msg) a.textContent = msg;
    a.className = 'age' + (why === null ? '' : why ? ' bad' : ' ok');
    p.querySelector('h2').textContent = `Player ${i + 1}`;
    p.querySelector('.rm').hidden = all().length === 1; p.querySelector('.rm').setAttribute('aria-label', `Remove player ${i + 1}`);
    if (!byRef() && why === '') going.push(`${val(p, 'first')} ${val(p, 'last')}`.trim() || `Player ${i + 1}`);
  });
  $('sum').replaceChildren(...going.map(n => row(n, `£${CAMP_FEE}`)));
  $('total').textContent = `£${going.length * CAMP_FEE}`;
};
const problem = (els, msg) => {
  els.forEach(e => { e.classList.add('bad-field'); e.setAttribute('aria-invalid', 'true'); });
  $('err').textContent = msg; $('err').hidden = false; els[0]?.focus();
};
const clear = e => { e.classList.remove('bad-field'); e.removeAttribute('aria-invalid'); };
const find = async () => {
  forget(); update();
  const from = { reference: v('ref'), email: v('refmail') };
  if (!from.reference || !from.email) { $('findmsg').textContent = 'Please enter both the reference number and the email address.'; return; }
  $('findbtn').disabled = true; $('findmsg').textContent = 'Looking';
  try {
    if (!live && !(await checkLive())) throw new Error('We could not reach the booking system. Please try again in a minute.');
    const { players } = await post('find-camp-players', from);
    if (v('ref') !== from.reference || v('refmail') !== from.email) { $('findmsg').textContent = ''; return; }
    found = { ...from, players };
    $('found').replaceChildren(...players.map((p, i) => {
      const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span'), name = document.createElement('strong');
      label.className = 'check'; input.type = 'checkbox'; input.value = i; input.disabled = !!p.problem; input.checked = players.length === 1 && !p.problem;
      name.textContent = p.name; text.append(name, p.problem ? `. ${p.problem}` : `, £${CAMP_FEE}`); label.append(input, text);
      return label;
    }));
    $('findmsg').textContent = players.every(p => p.problem) ? 'We found your entry, but nobody on it can be added.' : 'Tick each player who would like to come.';
  } catch (err) { $('findmsg').textContent = err.message; }
  finally { $('findbtn').disabled = false; update(); }
};
const add = focus => { box.append($('tpl').content.cloneNode(true)); update(); if (focus) get(box.lastElementChild, 'first').focus(); };
const ready = () => { $('send').disabled = false; $('send').textContent = 'Continue to payment'; };

$('add').onclick = () => add(true);
$('findbtn').onclick = find;
for (const i of ['ref', 'refmail']) {
  $(i).addEventListener('input', forget);
  $(i).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
}
box.addEventListener('click', e => { if (e.target.matches('.rm')) { e.target.closest('.player').remove(); update(); $('add').focus(); } });
$('form').addEventListener('input', e => { clear(e.target); $('err').hidden = true; update(); });
$('form').addEventListener('submit', async e => {
  e.preventDefault(); $('err').hidden = true;
  const form = $('form'); form.querySelectorAll('.bad-field').forEach(clear);
  if (campClosed()) return showClosed();
  // Only the half of the form that is showing has to be filled in
  const empty = [...form.querySelectorAll('[required]')].filter(x => !x.closest('[hidden]') && (x.type === 'checkbox' ? !x.checked : !x.value.trim()));
  if (empty.length) return problem(empty, 'Please complete the boxes marked in red, including the agreement tick box at the end.');
  let body;
  if (byRef()) {
    if (!found) return problem([$('ref')], 'Please press "Find my players" first.');
    if (!ticked().length) return problem([], 'Please tick at least one player.');
    body = { from: { reference: found.reference, email: found.email, picked: ticked() } };
  } else {
    if (!$('email').checkValidity()) return problem([$('email')], 'Please check the email address.');
    const players = [];
    for (const [i, p] of all().entries()) {
      const weight = kg(p), dob = readDate(p, 'dob'), exp = readDate(p, 'exp'), why = campProblem(dob, val(p, 'grade'));
      if (!(weight >= 10 && weight <= 200)) return problem([get(p, 'weight')], `Player ${i + 1}: please enter the weight in kilograms, for example 32.5.`);
      if (why) return problem([get(p, 'dobD')], `Player ${i + 1}: ${why}`);
      if (parseDate(exp) === null) return problem([get(p, 'expD')], `Player ${i + 1}: that licence expiry date is not a real date.`);
      players.push({ firstName: val(p, 'first'), lastName: val(p, 'last'), sex: val(p, 'gender'), dob, weight, grade: val(p, 'grade'), licenceBody: val(p, 'body'), licenceNumber: val(p, 'licence'), licenceExpiry: exp });
    }
    body = { contact: { name: v('contact_name'), club: v('club'), county: v('county'), country: v('country'), phone: v('phone'), email: v('email') }, players };
  }
  $('send').disabled = true; $('send').textContent = 'Sending';
  if (!live && !(await checkLive())) { ready(); return problem([], 'We could not reach the booking system, so nothing has been sent. Please try again in a minute.'); }
  let entryId;
  try {
    ({ entryId } = await post('save-entry', { ...body, kind: 'camp', website: v('website') }));
    location.href = (await post('create-stripe-checkout', { entryId })).url;
  } catch (err) {
    if (err.closed) return showClosed();
    if (entryId) { location.href = `/thankyou.html?entry_id=${entryId}`; return; } // has a button to try paying again
    problem([], `${err.message} Nothing has been sent.`); ready();
  }
});
addEventListener('pageshow', () => { ready(); update(); checkClosed(); });
setInterval(checkClosed, 30000);
add(); checkLive();
}
