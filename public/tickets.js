{
const $ = i => document.getElementById(i), v = i => $(i).value.trim();
const showClosed = () => { $('form').hidden = true; $('intro').hidden = true; $('closed').hidden = false; };
const checkClosed = () => { if (ticketsClosed()) showClosed(); };
const good = () => $('adults').checkValidity() && $('children').checkValidity();
const update = () => { $('total').textContent = good() ? `£${+v('adults') * ADULT_TICKET}` : '–'; };
const problem = (msg, field) => { $('err').textContent = msg; $('err').hidden = false; if (field) { $(field).classList.add('bad-field'); $(field).focus(); } };
const call = async (name, body) => {
  const r = await fetch('/.netlify/functions/' + name, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'We could not reach the ticket system.'), data);
  return data;
};
// Tickets go on sale at the same time as entries, once Stripe is set up
let live = false;
const checkLive = async () => {
  try { live = (await call('save-entry')).payments === true; } catch { live = false; }
  $('preview').hidden = live; return live;
};
const ready = () => { $('send').disabled = false; $('send').textContent = 'Continue to payment'; };
$('form').addEventListener('input', e => { e.target.classList.remove('bad-field'); $('err').hidden = true; update(); });
$('form').addEventListener('submit', async e => {
  e.preventDefault(); $('err').hidden = true;
  if (ticketsClosed()) return showClosed();
  if (!good()) return problem('Please enter whole numbers from 0 to 100.', $('adults').checkValidity() ? 'children' : 'adults');
  if (!+v('adults')) return problem('Please add at least one adult. Children under 16 must come with an adult.', 'adults');
  if (!v('name')) return problem('Please enter your name.', 'name');
  if (!v('email') || !$('email').checkValidity()) return problem('Please check the email address.', 'email');
  $('send').disabled = true; $('send').textContent = 'Sending';
  if (!live && !(await checkLive())) { ready(); return problem('Tickets are not on sale yet, so nothing has been sent.'); }
  let entryId;
  try {
    ({ entryId } = await call('save-entry', { kind: 'tickets', contact: { name: v('name'), phone: v('phone'), email: v('email') }, spectators: { adults: +v('adults'), children: +v('children') }, website: v('website') }));
    location.href = (await call('create-stripe-checkout', { entryId })).url;
  } catch (err) {
    if (err.closed) return showClosed();
    if (entryId) { location.href = `/thankyou.html?entry_id=${entryId}`; return; } // has a button to try paying again
    problem(`${err.message} Nothing has been sent. If you need help, email events@wajudo.org.uk.`); ready();
  }
});
addEventListener('pageshow', () => { ready(); update(); checkClosed(); });
setInterval(checkClosed, 30000);
checkLive();
}
