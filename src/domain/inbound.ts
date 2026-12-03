import { sku, warehouse } from './catalog';
import { addDays, isClosed } from './dates';
import type { Inbound, InboundEvent, Line, Status, Temp, Transport } from './types';

export const SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'] as const;
/** Trucks a warehouse dock can take in one two-hour slot. */
export const SLOT_CAPACITY = 2;

// ---------- reading an inbound ----------

export const units = (lines: Line[]) => lines.reduce((n, l) => n + l.expected, 0);

export function pallets(lines: { skuId: string; expected: number }[]): number {
  return lines.reduce((n, l) => n + Math.ceil(l.expected / sku(l.skuId).unitsPerPallet), 0);
}

export const isCounted = (line: Line) => line.received !== undefined;

/** Received minus expected. Negative is a shortage. */
export const difference = (line: Line) => (line.received ?? line.expected) - line.expected;

export const sellable = (line: Line) => Math.max(0, (line.received ?? 0) - (line.damaged ?? 0));

export const lineHasIssue = (line: Line) =>
  isCounted(line) && (difference(line) !== 0 || (line.damaged ?? 0) > 0);

export const hasDiscrepancy = (inb: Inbound) => inb.lines.some(lineHasIssue);

export interface Summary {
  expected: number;
  received: number;
  damaged: number;
  short: number;
  over: number;
  sellable: number;
}

export function summarise(lines: Line[]): Summary {
  const s: Summary = { expected: 0, received: 0, damaged: 0, short: 0, over: 0, sellable: 0 };
  for (const l of lines) {
    const d = difference(l);
    s.expected += l.expected;
    s.received += l.received ?? 0;
    s.damaged += l.damaged ?? 0;
    if (d < 0) s.short -= d;
    if (d > 0) s.over += d;
    s.sellable += sellable(l);
  }
  return s;
}

// ---------- lifecycle ----------

/** The steps a merchant sees, in order. needs_review and recount sit inside quality check. */
export const STEPS: Status[] = [
  'scheduled',
  'in_transit',
  'arrived',
  'under_qc',
  'received',
  'put_away',
];

export function stepIndex(status: Status): number {
  if (status === 'needs_review' || status === 'recount') return STEPS.indexOf('under_qc');
  return STEPS.indexOf(status);
}

export type Filter = 'all' | 'review' | 'upcoming' | 'warehouse' | 'done';

export function matches(inb: Inbound, f: Filter): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'review':
      return inb.status === 'needs_review';
    case 'upcoming':
      return inb.status === 'scheduled' || inb.status === 'in_transit';
    case 'warehouse':
      return ['arrived', 'under_qc', 'recount'].includes(inb.status);
    case 'done':
      return ['received', 'put_away', 'cancelled'].includes(inb.status);
  }
}

/** The warehouse side can move this inbound on. */
export const canAdvance = (s: Status) => !['needs_review', 'put_away', 'cancelled'].includes(s);

// ---------- booking ----------

export interface DraftLine {
  skuId: string;
  qty: string;
}

export interface Draft {
  warehouseId: string;
  supplierId: string;
  ref: string;
  date: string;
  slot: string;
  transport: Transport;
  lines: DraftLine[];
}

export const emptyDraft = (): Draft => ({
  warehouseId: '',
  supplierId: '',
  ref: '',
  date: '',
  slot: '',
  transport: 'sirdab',
  lines: [{ skuId: '', qty: '' }],
});

export type DraftError =
  | 'warehouse'
  | 'supplier'
  | 'date'
  | 'closed'
  | 'slot'
  | 'slotFull'
  | 'lines'
  | 'sku'
  | 'qty'
  | 'duplicate'
  | 'mixedTemps'
  | 'warehouseTemp';

export interface Problem {
  field: 'warehouse' | 'supplier' | 'date' | 'slot' | 'lines' | `line-${number}`;
  code: DraftError;
}

export function slotLoad(inbounds: Inbound[], warehouseId: string, date: string, slot: string) {
  return inbounds.filter(
    (i) =>
      i.status !== 'cancelled' &&
      i.warehouseId === warehouseId &&
      i.arrival.date === date &&
      i.arrival.slot === slot,
  ).length;
}

export function slotsFor(inbounds: Inbound[], warehouseId: string, date: string) {
  return SLOTS.map((slot) => ({
    slot,
    left: isClosed(date) ? 0 : SLOT_CAPACITY - slotLoad(inbounds, warehouseId, date, slot),
  }));
}

const validQty = (q: string) => /^\d+$/.test(q.trim()) && Number(q) > 0 && Number(q) <= 100_000;

/** The temperature an inbound needs, if its SKUs agree on one. */
export function draftTemp(d: Draft): Temp | 'mixed' | null {
  const temps = new Set(d.lines.filter((l) => l.skuId).map((l) => sku(l.skuId).temp));
  if (temps.size === 0) return null;
  if (temps.size > 1) return 'mixed';
  return [...temps][0] ?? null;
}

/** Earliest arrival: storage starts the day after booking. */
export const earliestDate = (today: string) => addDays(today, 1);

export function validate(d: Draft, today: string, inbounds: Inbound[]): Problem[] {
  const out: Problem[] = [];
  if (!d.warehouseId) out.push({ field: 'warehouse', code: 'warehouse' });
  if (!d.supplierId) out.push({ field: 'supplier', code: 'supplier' });

  if (!d.date || d.date < earliestDate(today)) out.push({ field: 'date', code: 'date' });
  else if (isClosed(d.date)) out.push({ field: 'date', code: 'closed' });

  if (!d.slot) out.push({ field: 'slot', code: 'slot' });
  else if (
    d.warehouseId &&
    d.date &&
    slotLoad(inbounds, d.warehouseId, d.date, d.slot) >= SLOT_CAPACITY
  )
    out.push({ field: 'slot', code: 'slotFull' });

  const seen = new Set<string>();
  const filled = d.lines.filter((l) => l.skuId || l.qty);
  if (filled.length === 0) out.push({ field: 'lines', code: 'lines' });
  d.lines.forEach((l, i) => {
    if (!l.skuId && !l.qty) return;
    const field = `line-${i}` as const;
    if (!l.skuId) out.push({ field, code: 'sku' });
    else if (seen.has(l.skuId)) out.push({ field, code: 'duplicate' });
    if (!validQty(l.qty)) out.push({ field, code: 'qty' });
    if (l.skuId) seen.add(l.skuId);
  });

  const temp = draftTemp(d);
  if (temp === 'mixed') out.push({ field: 'lines', code: 'mixedTemps' });
  else if (temp && d.warehouseId && !warehouse(d.warehouseId).temps.includes(temp))
    out.push({ field: 'warehouse', code: 'warehouseTemp' });

  return out;
}

/**
 * What the warehouse finds on a new booking, so the demo can walk through quality check.
 * The last line comes in about 5% short; the rest match.
 */
export function plannedCounts(lines: { skuId: string; expected: number }[]): Line[] {
  return lines.map((l, i) => {
    const last = i === lines.length - 1;
    const short = last ? Math.max(1, Math.round(l.expected * 0.05)) : 0;
    return {
      ...l,
      plan: { received: l.expected - short, damaged: 0, recountFound: Math.ceil(short / 2) },
    };
  });
}

export function newId(random: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 12; i++) s += Math.floor(random() * 16).toString(16);
  return `IB-${s.toUpperCase()}`;
}

export function fromDraft(d: Draft, id: string, now: string): Inbound {
  const temp = draftTemp(d);
  if (!temp || temp === 'mixed') throw new Error('Draft has no single temperature');
  const lines = d.lines
    .filter((l) => l.skuId && l.qty)
    .map((l) => ({ skuId: l.skuId, expected: Number(l.qty) }));
  return {
    id,
    ref: d.ref.trim(),
    supplierId: d.supplierId,
    warehouseId: d.warehouseId,
    temp,
    arrival: { date: d.date, slot: d.slot },
    transport: d.transport,
    lines: plannedCounts(lines),
    status: 'scheduled',
    events: [{ at: now, kind: 'created', by: 'you' }],
  };
}

// ---------- state ----------

export type Action =
  | { type: 'create'; inbound: Inbound }
  | { type: 'advance'; id: string; at: string }
  | { type: 'accept'; id: string; at: string }
  | { type: 'dispute'; id: string; at: string; note: string }
  | { type: 'cancel'; id: string; at: string };

const ev = (
  at: string,
  kind: InboundEvent['kind'],
  by: InboundEvent['by'],
  note?: string,
): InboundEvent => (note ? { at, kind, by, note } : { at, kind, by });

function count(lines: Line[]): Line[] {
  return lines.map((l) => ({
    ...l,
    received: l.plan?.received ?? l.expected,
    damaged: l.plan?.damaged ?? 0,
  }));
}

function recount(lines: Line[]): Line[] {
  return lines.map((l) => {
    if (!lineHasIssue(l) || difference(l) >= 0) return l;
    const found = l.plan?.recountFound ?? 0;
    return { ...l, received: Math.min(l.expected, (l.received ?? 0) + found) };
  });
}

/** Moves an inbound one step on, as the warehouse would. */
export function advance(inb: Inbound, now: string): Inbound {
  const push = (status: Status, ...events: InboundEvent[]) => ({
    ...inb,
    status,
    events: [...inb.events, ...events],
  });
  switch (inb.status) {
    case 'scheduled':
      return push('in_transit', ev(now, 'in_transit', 'warehouse'));
    case 'in_transit':
      return push('arrived', ev(now, 'arrived', 'warehouse'));
    case 'arrived':
      return push('under_qc', ev(now, 'qc_started', 'warehouse'));
    case 'under_qc':
    case 'recount': {
      const lines = inb.status === 'under_qc' ? count(inb.lines) : recount(inb.lines);
      const next = { ...inb, lines };
      const kind = inb.status === 'under_qc' ? 'counted' : 'recounted';
      if (hasDiscrepancy(next))
        return {
          ...next,
          status: 'needs_review',
          events: [...inb.events, ev(now, kind, 'warehouse')],
        };
      return {
        ...next,
        status: 'received',
        events: [...inb.events, ev(now, kind, 'warehouse'), ev(now, 'received', 'warehouse')],
      };
    }
    case 'received':
      return push('put_away', ev(now, 'put_away', 'warehouse'));
    default:
      return inb;
  }
}

export function reducer(state: Inbound[], a: Action): Inbound[] {
  if (a.type === 'create') return [a.inbound, ...state];
  return state.map((inb) => {
    if (inb.id !== a.id) return inb;
    switch (a.type) {
      case 'advance':
        return canAdvance(inb.status) ? advance(inb, a.at) : inb;
      case 'accept':
        if (inb.status !== 'needs_review') return inb;
        return {
          ...inb,
          status: 'received',
          events: [...inb.events, ev(a.at, 'accepted', 'you'), ev(a.at, 'received', 'warehouse')],
        };
      case 'dispute':
        if (inb.status !== 'needs_review' || !a.note.trim()) return inb;
        return {
          ...inb,
          status: 'recount',
          events: [...inb.events, ev(a.at, 'disputed', 'you', a.note.trim())],
        };
      case 'cancel':
        if (inb.status !== 'scheduled') return inb;
        return {
          ...inb,
          status: 'cancelled',
          events: [...inb.events, ev(a.at, 'cancelled', 'you')],
        };
    }
  });
}
