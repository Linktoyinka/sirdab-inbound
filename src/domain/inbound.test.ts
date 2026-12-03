import { describe, expect, it } from 'vitest';
import { addDays, isClosed } from './dates';
import {
  advance,
  draftTemp,
  emptyDraft,
  fromDraft,
  hasDiscrepancy,
  matches,
  newId,
  pallets,
  reducer,
  slotsFor,
  stepIndex,
  summarise,
  validate,
  type Draft,
} from './inbound';
import { seed } from './seed';
import type { Inbound } from './types';

// A Wednesday, so tomorrow is open and Friday is two days on.
const TODAY = '2026-12-02';
const NOW = '2026-12-02T09:00:00.000Z';

const inbounds = seed(TODAY);
const get = (list: Inbound[], id: string) => list.find((i) => i.id === id)!;

function draft(over: Partial<Draft> = {}): Draft {
  return {
    ...emptyDraft(),
    warehouseId: 'jed-khumra',
    supplierId: 'jazan-coffee',
    date: addDays(TODAY, 1),
    slot: '12:00',
    lines: [
      { skuId: 'cof-khw-1', qty: '250' },
      { skuId: 'crd-250', qty: '480' },
    ],
    ...over,
  };
}

describe('reading an inbound', () => {
  it('summarises shortages, damage and sellable units', () => {
    const s = summarise(get(inbounds, 'IB-6820606AC05C').lines);
    expect(s).toEqual({
      expected: 600,
      received: 588,
      damaged: 4,
      short: 12,
      over: 0,
      sellable: 584,
    });
  });

  it('counts overages apart from shortages', () => {
    const s = summarise(get(inbounds, 'IB-BE7E6D5029D7').lines);
    expect(s.over).toBe(4);
    expect(s.damaged).toBe(7);
  });

  it('works out pallets per SKU, rounding each line up', () => {
    // 250 / 200 per pallet = 2, 480 / 480 = 1
    expect(
      pallets([
        { skuId: 'cof-khw-1', expected: 250 },
        { skuId: 'crd-250', expected: 480 },
      ]),
    ).toBe(3);
  });

  it('puts review and recount inside the quality check step', () => {
    expect(stepIndex('needs_review')).toBe(stepIndex('under_qc'));
    expect(stepIndex('recount')).toBe(stepIndex('under_qc'));
    expect(stepIndex('put_away')).toBe(5);
  });

  it('filters the list', () => {
    expect(inbounds.filter((i) => matches(i, 'review'))).toHaveLength(2);
    expect(inbounds.filter((i) => matches(i, 'upcoming'))).toHaveLength(3);
    expect(inbounds.filter((i) => matches(i, 'done'))).toHaveLength(3);
  });
});

describe('booking', () => {
  it('accepts a complete draft', () => {
    expect(validate(draft(), TODAY, inbounds)).toEqual([]);
  });

  it('needs a warehouse, supplier, date, slot and at least one line', () => {
    const codes = validate(emptyDraft(), TODAY, inbounds).map((p) => p.code);
    expect(codes).toEqual(['warehouse', 'supplier', 'date', 'slot', 'lines']);
  });

  it('starts storage tomorrow at the earliest', () => {
    expect(validate(draft({ date: TODAY }), TODAY, inbounds).map((p) => p.code)).toContain('date');
  });

  it('refuses Fridays, when the network is closed', () => {
    const friday = addDays(TODAY, 2);
    expect(isClosed(friday)).toBe(true);
    expect(validate(draft({ date: friday }), TODAY, inbounds).map((p) => p.code)).toContain(
      'closed',
    );
    expect(slotsFor(inbounds, 'jed-khumra', friday).every((s) => s.left === 0)).toBe(true);
  });

  it('refuses a dock slot that is already full', () => {
    // Two trucks are already booked into Riyadh tomorrow at 10:00.
    const d = draft({ warehouseId: 'ruh-sulay', slot: '10:00' });
    expect(validate(d, TODAY, inbounds)).toContainEqual({ field: 'slot', code: 'slotFull' });
    expect(slotsFor(inbounds, 'ruh-sulay', d.date).find((s) => s.slot === '10:00')?.left).toBe(0);
  });

  it('keeps one temperature class per truck', () => {
    const d = draft({
      lines: [
        { skuId: 'cof-khw-1', qty: '10' },
        { skuId: 'lbn-1l', qty: '10' },
      ],
    });
    expect(draftTemp(d)).toBe('mixed');
    expect(validate(d, TODAY, inbounds).map((p) => p.code)).toContain('mixedTemps');
  });

  it('checks the warehouse can store that temperature', () => {
    const d = draft({ warehouseId: 'ruh-sulay', lines: [{ skuId: 'sam-40', qty: '90' }] });
    expect(validate(d, TODAY, inbounds)).toContainEqual({
      field: 'warehouse',
      code: 'warehouseTemp',
    });
  });

  it('flags bad quantities and repeated SKUs on their own line', () => {
    const d = draft({
      lines: [
        { skuId: 'cof-khw-1', qty: '0' },
        { skuId: 'cof-khw-1', qty: '12.5' },
        { skuId: '', qty: '' },
      ],
    });
    expect(validate(d, TODAY, inbounds)).toEqual([
      { field: 'line-0', code: 'qty' },
      { field: 'line-1', code: 'duplicate' },
      { field: 'line-1', code: 'qty' },
    ]);
  });

  it('builds a scheduled inbound and ignores empty lines', () => {
    const inb = fromDraft(
      draft({
        lines: [
          { skuId: 'cof-khw-1', qty: '250' },
          { skuId: '', qty: '' },
        ],
      }),
      'IB-X',
      NOW,
    );
    expect(inb.status).toBe('scheduled');
    expect(inb.temp).toBe('dry');
    expect(inb.lines).toHaveLength(1);
    expect(inb.events).toEqual([{ at: NOW, kind: 'created', by: 'you' }]);
  });

  it('makes Sirdab-style ids', () => {
    let n = 0;
    expect(newId(() => (n++ % 16) / 16)).toBe('IB-0123456789AB');
  });
});

describe('receiving', () => {
  it('walks a booking through the warehouse to a count that needs review', () => {
    let inb = fromDraft(draft(), 'IB-X', NOW);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      inb = advance(inb, NOW);
      seen.push(inb.status);
    }
    expect(seen).toEqual(['in_transit', 'arrived', 'under_qc', 'needs_review']);
    // The last line comes in 5% short: 480 * 0.05 = 24
    expect(summarise(inb.lines).short).toBe(24);
  });

  it('receives a clean count without asking the merchant', () => {
    const inb = advance(get(inbounds, 'IB-3F1A92C7E410'), NOW);
    expect(inb.status).toBe('received');
    expect(hasDiscrepancy(inb)).toBe(false);
    expect(inb.events.slice(-2).map((e) => e.kind)).toEqual(['counted', 'received']);
  });

  it('accepting the count receives the stock', () => {
    const next = reducer(inbounds, { type: 'accept', id: 'IB-6820606AC05C', at: NOW });
    const inb = get(next, 'IB-6820606AC05C');
    expect(inb.status).toBe('received');
    expect(inb.events.slice(-2).map((e) => [e.kind, e.by])).toEqual([
      ['accepted', 'you'],
      ['received', 'warehouse'],
    ]);
  });

  it('a dispute needs a reason, then a recount finds part of the shortage', () => {
    const id = 'IB-6820606AC05C';
    expect(reducer(inbounds, { type: 'dispute', id, at: NOW, note: '  ' })).toEqual(inbounds);

    let list = reducer(inbounds, { type: 'dispute', id, at: NOW, note: 'Supplier loaded 240' });
    expect(get(list, id).status).toBe('recount');
    expect(get(list, id).events.at(-1)).toMatchObject({
      kind: 'disputed',
      note: 'Supplier loaded 240',
    });

    list = reducer(list, { type: 'advance', id, at: NOW });
    const inb = get(list, id);
    // 6 of the 12 missing boxes turn up; the 4 damaged stay damaged, so it still needs review.
    expect(inb.lines[0]?.received).toBe(234);
    expect(inb.status).toBe('needs_review');
    expect(inb.events.at(-1)?.kind).toBe('recounted');
  });

  it('only cancels before the truck leaves', () => {
    const a = reducer(inbounds, { type: 'cancel', id: 'IB-0D5E2B7F9C18', at: NOW });
    expect(get(a, 'IB-0D5E2B7F9C18').status).toBe('cancelled');
    const b = reducer(inbounds, { type: 'cancel', id: 'IB-71C0D84B2A93', at: NOW });
    expect(get(b, 'IB-71C0D84B2A93').status).toBe('in_transit');
  });

  it('cancelled bookings free their dock slot', () => {
    const a = reducer(inbounds, { type: 'cancel', id: 'IB-0D5E2B7F9C18', at: NOW });
    expect(slotsFor(a, 'ruh-sulay', addDays(TODAY, 1)).find((s) => s.slot === '10:00')?.left).toBe(
      1,
    );
  });

  it('the warehouse cannot move on an inbound waiting for the merchant', () => {
    const next = reducer(inbounds, { type: 'advance', id: 'IB-6820606AC05C', at: NOW });
    expect(get(next, 'IB-6820606AC05C')).toBe(get(inbounds, 'IB-6820606AC05C'));
  });
});
