import { addDays, at, isClosed } from './dates';
import type { Inbound } from './types';

/** Sample inbounds for one merchant, dated around today so the demo always looks current. */
export function seed(today: string): Inbound[] {
  // Nothing arrives on a Friday: future dates move on a day, past dates move back one.
  const d = (n: number) => {
    const day = addDays(today, n);
    if (!isClosed(day)) return day;
    return addDays(day, n > 0 ? 1 : -1);
  };

  return [
    {
      id: 'IB-6820606AC05C',
      ref: 'PO-24117',
      supplierId: 'qassim-dates',
      warehouseId: 'ruh-sulay',
      temp: 'ambient',
      arrival: { date: d(0), slot: '08:00' },
      transport: 'sirdab',
      status: 'needs_review',
      lines: [
        {
          skuId: 'dat-suk-3',
          expected: 240,
          received: 228,
          damaged: 4,
          plan: { received: 228, damaged: 4, recountFound: 6 },
        },
        { skuId: 'dat-khl-1', expected: 360, received: 360, damaged: 0 },
      ],
      events: [
        { at: at(d(-2), '15:12'), kind: 'created', by: 'you' },
        { at: at(d(0), '06:40'), kind: 'in_transit', by: 'warehouse' },
        { at: at(d(0), '08:21'), kind: 'arrived', by: 'warehouse' },
        { at: at(d(0), '08:55'), kind: 'qc_started', by: 'warehouse' },
        { at: at(d(0), '10:32'), kind: 'counted', by: 'warehouse' },
      ],
    },
    {
      id: 'IB-BE7E6D5029D7',
      ref: 'PO-24121',
      supplierId: 'eastern-dairy',
      warehouseId: 'dmm-second',
      temp: 'chilled',
      arrival: { date: d(-1), slot: '16:00' },
      transport: 'own',
      status: 'needs_review',
      lines: [
        {
          skuId: 'lbn-1l',
          expected: 96,
          received: 96,
          damaged: 7,
          plan: { received: 96, damaged: 7 },
        },
        { skuId: 'crm-500', expected: 128, received: 132, damaged: 0 },
      ],
      events: [
        { at: at(d(-3), '11:05'), kind: 'created', by: 'you' },
        { at: at(d(-1), '16:18'), kind: 'arrived', by: 'warehouse' },
        { at: at(d(-1), '16:40'), kind: 'qc_started', by: 'warehouse' },
        {
          at: at(d(-1), '18:02'),
          kind: 'counted',
          by: 'warehouse',
          note: {
            en: 'Seven crates leaking at the seal, set aside in the chiller.',
            ar: 'سبعة صناديق فيها تسريب عند الختم، تم عزلها في غرفة التبريد.',
          },
        },
      ],
    },
    {
      id: 'IB-3F1A92C7E410',
      ref: 'PO-24125',
      supplierId: 'jazan-coffee',
      warehouseId: 'jed-khumra',
      temp: 'dry',
      arrival: { date: d(0), slot: '12:00' },
      transport: 'sirdab',
      status: 'under_qc',
      lines: [
        { skuId: 'cof-khw-1', expected: 400, plan: { received: 400, damaged: 0 } },
        { skuId: 'crd-250', expected: 960, plan: { received: 960, damaged: 0 } },
      ],
      events: [
        { at: at(d(-1), '09:30'), kind: 'created', by: 'you' },
        { at: at(d(0), '09:50'), kind: 'in_transit', by: 'warehouse' },
        { at: at(d(0), '12:07'), kind: 'arrived', by: 'warehouse' },
        { at: at(d(0), '12:30'), kind: 'qc_started', by: 'warehouse' },
      ],
    },
    {
      id: 'IB-71C0D84B2A93',
      ref: 'PO-24130',
      supplierId: 'gulf-pack',
      warehouseId: 'ruh-sulay',
      temp: 'dry',
      arrival: { date: d(0), slot: '14:00' },
      transport: 'sirdab',
      status: 'in_transit',
      lines: [
        { skuId: 'cup-12', expected: 160, plan: { received: 150, damaged: 2, recountFound: 10 } },
      ],
      events: [
        { at: at(d(-2), '13:44'), kind: 'created', by: 'you' },
        { at: at(d(0), '11:15'), kind: 'in_transit', by: 'warehouse' },
      ],
    },
    {
      id: 'IB-0D5E2B7F9C18',
      ref: 'PO-24133',
      supplierId: 'jazan-coffee',
      warehouseId: 'ruh-sulay',
      temp: 'dry',
      arrival: { date: d(1), slot: '10:00' },
      transport: 'sirdab',
      status: 'scheduled',
      lines: [
        { skuId: 'cof-khw-1', expected: 600, plan: { received: 600, damaged: 0 } },
        { skuId: 'crd-250', expected: 480, plan: { received: 472, damaged: 0, recountFound: 8 } },
      ],
      events: [{ at: at(d(-1), '17:20'), kind: 'created', by: 'you' }],
    },
    {
      id: 'IB-9A4C61E3B5D2',
      ref: '',
      supplierId: 'qassim-dates',
      warehouseId: 'ruh-sulay',
      temp: 'ambient',
      arrival: { date: d(1), slot: '10:00' },
      transport: 'own',
      status: 'scheduled',
      lines: [{ skuId: 'dat-khl-1', expected: 240, plan: { received: 240, damaged: 0 } }],
      events: [{ at: at(d(0), '07:58'), kind: 'created', by: 'you' }],
    },
    {
      id: 'IB-5B8E0F2A7C36',
      ref: 'PO-24098',
      supplierId: 'qassim-dates',
      warehouseId: 'ruh-sulay',
      temp: 'ambient',
      arrival: { date: d(-4), slot: '10:00' },
      transport: 'sirdab',
      status: 'put_away',
      lines: [
        { skuId: 'dat-suk-3', expected: 180, received: 180, damaged: 0 },
        { skuId: 'dat-khl-1', expected: 240, received: 240, damaged: 0 },
      ],
      events: [
        { at: at(d(-6), '10:02'), kind: 'created', by: 'you' },
        { at: at(d(-4), '08:10'), kind: 'in_transit', by: 'warehouse' },
        { at: at(d(-4), '10:16'), kind: 'arrived', by: 'warehouse' },
        { at: at(d(-4), '10:35'), kind: 'qc_started', by: 'warehouse' },
        { at: at(d(-4), '12:05'), kind: 'counted', by: 'warehouse' },
        { at: at(d(-4), '12:05'), kind: 'received', by: 'warehouse' },
        { at: at(d(-4), '15:40'), kind: 'put_away', by: 'warehouse' },
      ],
    },
    {
      id: 'IB-E26F4A0B8D71',
      ref: 'PO-24081',
      supplierId: 'gulf-pack',
      warehouseId: 'jed-khumra',
      temp: 'dry',
      arrival: { date: d(-8), slot: '08:00' },
      transport: 'sirdab',
      status: 'put_away',
      lines: [{ skuId: 'cup-12', expected: 120, received: 118, damaged: 0 }],
      events: [
        { at: at(d(-10), '14:30'), kind: 'created', by: 'you' },
        { at: at(d(-8), '08:12'), kind: 'arrived', by: 'warehouse' },
        { at: at(d(-8), '08:40'), kind: 'qc_started', by: 'warehouse' },
        { at: at(d(-8), '09:55'), kind: 'counted', by: 'warehouse' },
        {
          at: at(d(-8), '11:20'),
          kind: 'disputed',
          by: 'you',
          note: {
            en: 'Supplier packing list shows 120 cartons. Please recount pallet 2.',
            ar: 'قائمة التعبئة من المورد فيها ١٢٠ كرتون. نرجو إعادة عد الطبلية رقم ٢.',
          },
        },
        {
          at: at(d(-7), '10:05'),
          kind: 'recounted',
          by: 'warehouse',
          note: {
            en: 'Recount confirms 118. Two cartons were never loaded; photos of the seal attached to the supplier claim.',
            ar: 'إعادة العد تؤكد ١١٨. كرتونين ما تم تحميلهم أصلاً، وأرفقنا صور الختم لمطالبة المورد.',
          },
        },
        { at: at(d(-7), '10:30'), kind: 'accepted', by: 'you' },
        { at: at(d(-7), '10:30'), kind: 'received', by: 'warehouse' },
        { at: at(d(-7), '14:10'), kind: 'put_away', by: 'warehouse' },
      ],
    },
    {
      id: 'IB-C47B19D06E2F',
      ref: 'PO-24102',
      supplierId: 'eastern-dairy',
      warehouseId: 'dmm-second',
      temp: 'chilled',
      arrival: { date: d(-5), slot: '12:00' },
      transport: 'own',
      status: 'cancelled',
      lines: [{ skuId: 'lbn-1l', expected: 144 }],
      events: [
        { at: at(d(-9), '16:00'), kind: 'created', by: 'you' },
        { at: at(d(-6), '09:12'), kind: 'cancelled', by: 'you' },
      ],
    },
  ];
}
