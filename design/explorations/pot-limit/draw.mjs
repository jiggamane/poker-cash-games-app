/**
 * The pot-limit screen as a function of a hand. No imports, so the page
 * inlines it: the live phone and the drawn phones run this over the same
 * engine. `init` hands it the engine and the kit's icons.
 *
 *   h = { middle, acts: [{kind,to,had}], had, typing: null | { field, digits } }
 *   field: 'middle' | 'sb' | 'bb' | 'amount'
 */
let E, ico;
export function init(engine, icons) { E = engine; ico = icons; }

export const usd = (n) => `<span class="m">$${Number(n).toLocaleString('en-US')}</span>`;
const ACT = { sb: 'Small blind', bb: 'Big blind', bet: 'Bet', call: 'Call', raise: 'Raise to' };
const FIELD = { middle: 'Pot before the action', sb: 'Small blind', bb: 'Big blind' };

export function potScreen(h) {
  const n = E.next(h.middle, h.acts, h.had);
  const ok = n.problem === null, raise = n.kind === 'raise', t = n.table;
  const typing = h.typing, typed = typing ? Number(typing.digits || 0) : 0;

  /* ── the answer, on the ink ── */
  const who = h.had > 0 ? `A player with ${usd(h.had)} in` : 'Next player';
  const hero = `<div class="thero pl-hero"><div class="pl-hl">${ok ? `${who} can ${raise ? 'raise to' : 'bet up to'}` : 'Pot limit'}</div>
    <div class="row" style="border:0;padding:0;min-height:0;align-items:flex-end"><div class="big" data-max>${ok ? usd(n.max.to) : '—'}</div>
    <div class="side">${!ok ? '' : !raise ? 'the whole pot' : n.call === 0 ? `nothing to call<br>+ ${usd(n.max.by)} raise` : `call ${usd(n.call)}<br>+ ${usd(n.max.by)} raise`}</div></div></div>`;

  /* ── the hand: the money before the action, then every action ── */
  const edit = typing && typing.field === 'middle';
  const rows = [`<div class="row" data-edit="middle"><div class="n">Pot before the action<small>earlier rounds, antes</small></div>
    <div class="a"><span class="pl-box${edit ? ' on' : ''}">${usd(edit ? typed : h.middle)}</span></div></div>`,
    ...t.rows.map((r, i) => `<div class="row"><span class="pl-n">${i + 1}</span><div class="n">${ACT[r.kind]}${
      r.had > 0 ? `<small>had ${usd(r.had)} in, adds ${usd(r.added)}</small>` : ''}</div><div class="a">${usd(r.to)}<small>pot ${usd(r.pot)}</small></div></div>`)];
  const hand = `<div class="card pl-hand">${rows.join('')}</div>`;

  const had = ok && n.hadChoices.length && !typing
    ? `<div class="pl-had"><span>Next player already has in</span><div class="chips">${
      [0, ...n.hadChoices].map((v) => `<span class="chip${v === h.had ? ' on' : ''}" data-had="${v}">${v === 0 ? 'Nothing' : usd(v)}</span>`).join('')}</div></div>` : '';

  /* ── why: the sum as the rule says it, then the rule ── */
  const step = (k, l, f, sub = '', total = false) => `<div class="pl-step${total ? ' tot' : ''}"><i>${k}</i><div>${l}${sub ? `<small>${sub}</small>` : ''}</div><b>${f}</b></div>`;
  const terms = [h.middle, ...t.ins.filter((_, i) => true)].filter((v) => v > 0);
  let why = '';
  if (ok && !typing) {
    const sum = [...terms.map(usd), ...(n.call > 0 ? [`${usd(n.call)} call`] : [])].join(' + ');
    const steps = raise
      ? [step(1, n.call === 0 ? 'Nothing to call' : 'Call first', usd(n.call), h.had > 0 && n.call > 0 ? `${usd(t.facing)} − ${usd(h.had)} already in` : ''),
        step(2, n.call === 0 ? 'The pot' : 'The pot with that call', usd(n.potWithCall), terms.length + (n.call > 0 ? 1 : 0) > 1 ? sum : ''),
        step(3, 'Raise by up to that', `+${usd(n.max.by)}`),
        step('=', 'Raise to', usd(n.max.to), `${usd(t.facing)} + ${usd(n.max.by)}`, true)]
      : [step(1, 'The pot', usd(n.potNow)), step('=', 'Bet up to', usd(n.max.to), '', true)];
    why = `<div class="lbl q">How it adds up</div><div class="card pad pl-why">${steps.join('')}<div class="pl-rules">${
      n.notes.map((k) => `<p>${E.POT_LIMIT_RULES[k]}</p>`).join('')}</div></div>`;
  }

  /* ── the foot: one-tap actions, or the keypad ── */
  const size = (label, to, act, strong = false) => `<span class="pl-sz${strong ? ' strong' : ''}" data-act="${act}"><small>${label}</small><b>${to === null ? '…' : usd(to)}</b></span>`;
  let foot;
  if (typing) {
    const amount = typing.field === 'amount';
    const lo = raise ? n.minTo : 1, hi = n.max.to;
    const bad = amount && typed > 0 && (typed > hi || (raise && typed <= t.facing));
    const blocked = amount ? typed === 0 || bad : typing.field === 'bb' ? typed === 0 || typed < h.typing.sb : typing.field === 'sb' ? typed === 0 : false;
    const hint = amount
      ? typed > hi ? `<span class="red">over the pot: the most is ${usd(hi)}</span>`
        : raise ? `least ${usd(lo)} · most ${usd(hi)}` : `most ${usd(hi)}`
      : typing.field === 'middle' ? 'everything already in the middle' : typing.field === 'sb' ? 'then the big blind' : `small blind ${usd(h.typing.sb)}`;
    foot = `<div class="pl-dock"><div class="pl-typed"><div><b>${amount ? (raise ? 'Raise to' : 'Bet') : FIELD[typing.field]}</b><small>${hint}</small></div><span class="pl-box on big">${usd(typed)}</span></div>
      <div class="kp">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((k) => `<span data-k="${k}"${k === '00' ? ' class="muted"' : ''}>${k}</span>`).join('')}<span data-k="del">${ico('backspace', 22)}</span></div></div>
      <div data-done${blocked ? ' data-blocked' : ''}>${blocked ? '%DONE_BLOCKED%' : '%DONE%'}</div>`;
  } else {
    const tools = `<div class="pl-quiet">${h.acts.length ? '<span data-act="undo">Undo</span><span data-act="street">Next round</span>' : '<span data-act="blinds">Post blinds</span>'}</div>`;
    const main = !ok
      ? `<p class="pl-empty">Type the pot, or post the blinds.</p>`
      : raise
        ? `<div class="pl-call" data-act="call">Call <b>${usd(n.call)}</b></div>
           <div class="pl-row"><em>Raise to</em>${size('Min', n.minTo, 'min')}${size('½ pot', n.half.to, 'half')}${size('Pot', n.max.to, 'pot', true)}${size('Other', null, 'other')}</div>`
        : `<div class="pl-row"><em>Bet</em>${size('½ pot', n.half.to, 'half')}${size('¾ pot', n.threeQuarters.to, 'threeQuarters')}${size('Pot', n.max.to, 'pot', true)}${size('Other', null, 'other')}</div>`;
    foot = `<div class="pl-dock">${main}${tools}</div>`;
  }
  return { hero, body: [hand, had, why], foot, next: n };
}

/** One tap or key on the hand. Returns the new hand; the page and the drawn phones both use it. */
export function step(h, ev) {
  const n = E.next(h.middle, h.acts, h.had), t = n.table;
  const act = (kind, to) => ({ ...h, acts: [...h.acts, { kind, to, had: h.had }], had: 0, typing: null });
  const put = (to) => act(t.facing === 0 ? 'bet' : 'raise', to);
  if (ev.restart) return { middle: 0, acts: [], had: 0, typing: { field: 'middle', digits: '' } };
  if (ev.edit) return { ...h, typing: { field: 'middle', digits: '' } };
  if (ev.had !== undefined) return { ...h, had: ev.had };
  if (ev.k !== undefined) {
    if (!h.typing) return h;
    const d = h.typing.digits;
    return { ...h, typing: { ...h.typing, digits: ev.k === 'del' ? d.slice(0, -1) : (d + ev.k).replace(/^0+/, '').slice(0, 7) } };
  }
  if (ev.done) {
    const v = Number(h.typing.digits || 0), f = h.typing.field;
    if (f === 'middle') return { ...h, middle: h.typing.digits === '' ? h.middle : v, acts: h.typing.digits === '' ? h.acts : [], had: 0, typing: null };
    if (f === 'sb') return { ...h, typing: { field: 'bb', digits: '', sb: v } };
    if (f === 'bb') return { ...h, acts: [{ kind: 'sb', to: h.typing.sb, had: 0 }, { kind: 'bb', to: v, had: 0 }], had: 0, typing: null };
    return put(v);
  }
  switch (ev.act) {
    case 'call': return act('call', t.facing);
    case 'min': return put(n.minTo);
    case 'half': return put(n.half.to);
    case 'threeQuarters': return put(n.threeQuarters.to);
    case 'pot': return put(n.max.to);
    case 'other': return { ...h, typing: { field: 'amount', digits: '' } };
    case 'blinds': return { ...h, typing: { field: 'sb', digits: '' } };
    case 'undo': return { ...h, acts: h.acts.slice(0, -1), had: 0 };
    case 'street': return { middle: h.middle + t.total, acts: [], had: 0, typing: null };
  }
  return h;
}
