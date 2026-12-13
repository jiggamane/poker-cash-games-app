/**
 * The pot-limit screen as a function of a hand, second take (13 December):
 * the pot, the players who acted before you, and the answer. No imports, so
 * the page inlines it: the live phone and the drawn phones run this.
 *
 *   h = { middle, acts: [{kind,to,had}], had, typing: null | { field, digits, sb? } }
 *   field: 'middle' | 'sb' | 'bb' | 'amount'
 */
let E, ico;
export function init(engine, icons) { E = engine; ico = icons; }

export const usd = (n) => `<span class="m">$${Number(n).toLocaleString('en-US')}</span>`;
const did = (r) => r.kind === 'sb' ? 'Small blind' : r.kind === 'bb' ? 'Big blind' : r.kind === 'bet' ? 'Bet' : r.kind === 'call' ? 'Call' : 'Raise to';

export function potScreen(h) {
  const n = E.next(h.middle, h.acts, h.had);
  const ok = n.problem === null, raise = n.kind === 'raise', t = n.table;
  const typing = h.typing, typed = typing ? Number(typing.digits || 0) : 0;

  /* ── the answer ── */
  /* WHILE AN AMOUNT IS BEING TYPED THE ANSWER IS FOR THE HAND AS IT WOULD BE
     (the owner, 13 December): each digit moves the big number, so what the
     entry does is seen before Done. An amount that cannot be logged shows no
     number, and says why in the line under it. */
  const amount = typing && typing.field === 'amount';
  const over = amount && typed > n.max.to, under = amount && raise && typed > 0 && typed <= t.facing;
  const who = `Player ${t.rows.length + 1}`;
  let lead, big, sub;
  const answer = (m, label) => {
    const r = m.kind === 'raise';
    lead = label ?? (r ? 'You can raise to' : 'You can bet');
    big = usd(m.max.to);
    sub = !r ? 'the size of the pot' : m.call === 0 ? `raise ${usd(m.max.by)}` : `call ${usd(m.call)}, then raise ${usd(m.max.by)} more`;
  };
  if (!typing) {
    if (ok) answer(n); else { lead = 'You can bet'; big = '—'; sub = 'Start with the pot.'; }
  } else if (typing.field === 'middle') {
    const m = E.next(typing.digits === '' ? h.middle : typed, h.acts, 0);
    if (m.problem === null) answer(m); else { lead = 'You can bet'; big = '—'; sub = 'Start with the pot.'; }
  } else if (typing.field === 'sb' || (typing.field === 'bb' && (typed === 0 || typed < typing.sb))) {
    lead = 'You can raise to'; big = '—'; sub = typing.field === 'sb' ? 'Type the small blind, then the big blind.' : 'Now the big blind.';
  } else if (typing.field === 'bb') {
    answer(E.next(h.middle, [{ kind: 'sb', to: typing.sb, had: 0 }, { kind: 'bb', to: typed, had: 0 }], 0), 'With these blinds, you can raise to');
  } else if (typed === 0) {
    lead = `If ${who} ${raise ? 'raises' : 'bets'}…`; big = '—'; sub = 'Pick a size or type the amount.';
  } else if (over) {
    lead = `${who} cannot ${raise ? 'raise to' : 'bet'} ${usd(typed)}`; big = '—'; sub = `The most ${who} can ${raise ? 'raise to' : 'bet'} is ${usd(n.max.to)}.`;
  } else if (under) {
    lead = `${who} cannot raise to ${usd(typed)}`; big = '—'; sub = `A raise is more than the bet of ${usd(t.facing)}.`;
  } else {
    answer(E.next(h.middle, [...h.acts, { kind: raise ? 'raise' : 'bet', to: typed, had: 0 }], 0), `If ${who} ${raise ? 'raises to' : 'bets'} ${usd(typed)}, you can raise to`);
  }
  const hero = `<div class="thero pl-hero${typing ? ' preview' : ''}"><div class="pl-hl">${lead}</div>
    <div class="big" data-max>${big}</div><div class="pl-sub">${sub}</div></div>`;

  /* ── the pot, then the players before you ── */
  const edit = typing && typing.field === 'middle';
  const pot = `<div class="card pl-pot" data-edit="middle"><div><b>Pot</b><small>before this round of betting</small></div><span class="pl-box${edit ? ' on' : ''}">${usd(edit ? typed : h.middle)}</span></div>`;
  const last = t.rows.length - 1;
  const players = t.rows.length
    ? `<div class="lbl q">Before you</div><div class="card pl-list">${t.rows.map((r, i) =>
      `<div class="row"><span class="pl-who">${i + 1}</span><div class="n">${did(r)}</div><div class="a">${usd(r.to)}</div>${
        i === last && !typing ? `<span class="pl-x" data-act="undo" aria-label="Remove">${ico('close', 14)}</span>` : '<span class="pl-x none"></span>'}</div>`).join('')}</div>`
    : '';
  const had = ok && n.hadChoices.length && !typing
    ? `<div class="pl-had"><span>Do you already have chips in this round?</span><div class="chips">${
      [0, ...n.hadChoices].map((v) => `<span class="chip${v === h.had ? ' on' : ''}" data-had="${v}">${v === 0 ? 'No' : usd(v)}</span>`).join('')}</div></div>` : '';

  /* ── why, in two lines ── */
  let why = '';
  if (ok && !typing) {
    const bets = t.total;
    const parts = [h.middle > 0 ? `${usd(h.middle)} pot` : '', bets > 0 ? `${usd(bets)} in bets` : '', n.call > 0 ? `your ${usd(n.call)} call` : ''].filter(Boolean);
    why = `<div class="pl-why"><p><b>Pot limit:</b> ${raise ? 'you call first, then you can raise by everything in the pot.' : 'with no bet yet, the most you can bet is the pot.'}</p>${
      raise ? `<p>${parts.join(' + ')} = ${usd(n.potWithCall)}. That is your raise, on top of the bet of ${usd(t.facing)}.</p>` : ''}${
      n.notes.includes('blinds') ? '<p>The small blind is counted as posted. If your game counts it as a full big blind, enter it as one.</p>' : ''}</div>`;
  }

  /* ── the foot: add the next player, or the keypad ── */
  let foot;
  if (typing) {
    const hi = n.max.to;
    const blocked = amount ? typed === 0 || over || under : typing.field === 'middle' ? false : typed === 0 || (typing.field === 'bb' && typed < typing.sb);
    const title = amount ? `${who} ${raise ? 'raises to' : 'bets'}` : typing.field === 'middle' ? 'Pot' : typing.field === 'sb' ? 'Small blind' : 'Big blind';
    const hint = over ? `<span class="red">too much: at most ${usd(hi)}</span>` : under ? `<span class="red">more than ${usd(t.facing)}</span>` : amount ? `up to ${usd(hi)}` : typing.field === 'middle' ? 'chips in the middle' : '';
    const quick = amount
      ? `<div class="pl-quick">${(raise
        ? [['2×', Math.min(2 * t.facing, hi)], ['3×', Math.min(3 * t.facing, hi)], ['Pot', hi]]
        : [['½ pot', n.half.to], ['Pot', hi]]).map(([l, v]) => `<span data-to="${v}"><small>${l}</small><b>${usd(v)}</b></span>`).join('')}</div>` : '';
    foot = `<div class="pl-dock"><div class="pl-typed"><div><b>${title}</b><small>${hint}</small></div><span class="pl-box on big">${usd(typed)}</span></div>${quick}
      <div class="kp">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((k) => `<span data-k="${k}"${k === '00' ? ' class="muted"' : ''}>${k}</span>`).join('')}<span data-k="del">${ico('backspace', 22)}</span></div></div>
      <div data-done${blocked ? ' data-blocked' : ''}>${blocked ? '%DONE_BLOCKED%' : '%DONE%'}</div>`;
  } else {
    foot = `<div class="pl-dock"><div class="pl-add">${t.rows.length ? `Add ${who}, before you` : 'Did anyone act before you?'}</div><div class="pl-btns">${
      raise
        ? `<span class="pl-btn" data-act="call">Call<b>${usd(t.facing)}</b></span><span class="pl-btn" data-act="other">Raise</span>`
        : `<span class="pl-btn${ok ? '' : ' dead'}" data-act="other">Bet</span><span class="pl-btn" data-act="blinds">Blinds</span>`}</div></div>`;
  }
  return { hero, body: [pot, players, had, why], foot, next: n };
}

/** One tap or key on the hand. The page and the drawn phones both use it. */
export function step(h, ev) {
  const n = E.next(h.middle, h.acts, h.had), t = n.table;
  const put = (to) => ({ ...h, acts: [...h.acts, { kind: t.facing === 0 ? 'bet' : to === t.facing ? 'call' : 'raise', to, had: 0 }], had: 0, typing: null });
  if (ev.restart) return { middle: 0, acts: [], had: 0, typing: { field: 'middle', digits: '' } };
  if (ev.edit) return { ...h, typing: { field: 'middle', digits: '' } };
  if (ev.had !== undefined) return { ...h, had: ev.had };
  if (ev.to !== undefined) return put(ev.to);
  if (ev.k !== undefined) {
    if (!h.typing) return h;
    const d = h.typing.digits;
    return { ...h, typing: { ...h.typing, digits: ev.k === 'del' ? d.slice(0, -1) : (d + ev.k).replace(/^0+/, '').slice(0, 7) } };
  }
  if (ev.done) {
    const v = Number(h.typing.digits || 0), f = h.typing.field;
    if (f === 'middle') return { ...h, middle: h.typing.digits === '' ? h.middle : v, typing: null };
    if (f === 'sb') return { ...h, typing: { field: 'bb', digits: '', sb: v } };
    if (f === 'bb') return { ...h, acts: [{ kind: 'sb', to: h.typing.sb, had: 0 }, { kind: 'bb', to: v, had: 0 }], had: 0, typing: null };
    return put(v);
  }
  switch (ev.act) {
    case 'call': return put(t.facing);
    case 'other': return n.problem ? h : { ...h, typing: { field: 'amount', digits: '' } };
    case 'blinds': return { ...h, typing: { field: 'sb', digits: '' } };
    case 'undo': {
      const k = h.acts.length && h.acts[h.acts.length - 1].kind === 'bb' ? 2 : 1;
      return { ...h, acts: h.acts.slice(0, -k), had: 0 };
    }
  }
  return h;
}
