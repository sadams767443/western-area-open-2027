{
const $ = i => document.getElementById(i), id = new URLSearchParams(location.search).get('entry_id') || '';
const say = (title, lead) => { $('title').textContent = title; $('lead').textContent = lead; document.title = title + ': West of England Open 2027'; };
const money = n => '£' + (Number.isInteger(n) ? n : n.toFixed(2));
const load = async tries => {
  const r = await fetch('/.netlify/functions/confirm-entry?entry_id=' + encodeURIComponent(id));
  const e = await r.json();
  if (!r.ok) throw new Error(e.error);
  // A card payment can take a few seconds to show as paid
  if (e.status === 'pending' && e.canPay && tries > 0) { await new Promise(ok => setTimeout(ok, 2000)); return load(tries - 1); }
  return e;
};
const show = e => {
  $('list').replaceChildren(...e.players.map(p => {
    const row = document.createElement('div'); row.className = 'row';
    for (const t of [`${p.name}, ${p.event}`, money(p.feeGBP)]) { const s = document.createElement('span'); s.textContent = t; row.append(s); }
    return row;
  }));
  const line = (a, b) => { const r = document.createElement('div'); r.className = 'row'; for (const t of [a, b]) { const s = document.createElement('span'); s.textContent = t; r.append(s); } $('list').append(r); };
  if (e.tickets) line('Spectators: ' + e.tickets, e.ticketsGBP ? money(e.ticketsGBP) : 'Free');
  const only = e.kind === 'tickets', camp = e.kind === 'camp', word = only || camp ? 'order' : 'entry';
  $('camp').hidden = e.status !== 'paid' || !e.players.some(p => p.camp);
  if (camp) $('dh').textContent = 'Players booked';
  if (only) $('dh').textContent = 'Your order';
  if (e.discountGBP) { const f = document.createElement('div'); f.className = 'row'; for (const t of ['Free player code', '-' + money(e.discountGBP)]) { const s = document.createElement('span'); s.textContent = t; f.append(s); } $('list').append(f); }
  document.querySelectorAll('.ref').forEach(x => { x.textContent = e.reference; });
  document.querySelectorAll('.amount').forEach(x => { x.textContent = money(e.totalGBP); });
  $('mail').textContent = e.emailed ? 'We have also emailed you these details.' : 'Please print this page or take a screenshot for your records.';
  $('details').hidden = false;
  $('junk').hidden = e.status !== 'paid';
  if (e.status === 'paid' && e.tickets) {
    $('seats').textContent = e.tickets + '.'; $('doorname').textContent = 'Booked by ' + e.name + '.'; $('door').hidden = false;
    $('doormsg').textContent = e.emailed ? 'Please show your confirmation email at the door, on your phone or printed.' : 'We could not confirm that your email was sent, so please print this page or take a screenshot, and show it at the door.';
  }
  if (e.status === 'paid' && only) say('You have your tickets', 'Thank you, your payment is complete. See you in Bath.');
  else if (e.status === 'paid' && camp) say('Camp place booked', 'Thank you, your booking is complete. See you in Bath on 19 and 20 July 2027.');
  else if (e.status === 'paid') { say('You are entered', 'Thank you, your entry is complete. See you in Bath on 17 and 18 July 2027.'); $('next').hidden = false; }
  else if (e.status === 'cancelled') say(only ? 'Tickets cancelled' : camp ? 'Booking cancelled' : 'Entry cancelled', `This ${word} has been cancelled. Please email us if that is not right.`);
  else if (e.closed) say('Payment not completed', (only ? 'Ticket sales have closed' : camp ? 'Camp bookings have closed' : 'Entries are now closed') + ' and we have not received a payment. If you have just paid, wait a minute and refresh this page. Otherwise, please email events@wajudo.org.uk.');
  else if (!e.canPay) say('Entry received', 'Your entry is saved. Card payment is not switched on yet, so there is nothing to pay today. We will contact you when it is ready.');
  else { say('Payment not completed', `Your ${word} is saved, but we have not received your payment yet.`); $('card').hidden = false; }
};
$('print').onclick = () => print();
$('retry').onclick = async () => {
  $('retry').disabled = true; $('cardmsg').hidden = true;
  try {
    const r = await fetch('/.netlify/functions/create-stripe-checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entryId: id }) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error);
    location.href = d.url;
  } catch (err) { $('cardmsg').textContent = `${err.message} Please try again shortly, or email us.`; $('cardmsg').hidden = false; $('retry').disabled = false; }
};
load(4).then(show).catch(err => say('We could not show this entry', `${err.message || 'Please check your connection and refresh the page.'} If you have paid, do not pay again. Email events@wajudo.org.uk and we will check.`));
}
