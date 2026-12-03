import type { Sku, Supplier, Warehouse } from './types';

export const MERCHANT = { en: 'Bunn and Tamr Trading', ar: 'مؤسسة بن وتمر التجارية' };

export const WAREHOUSES: Warehouse[] = [
  {
    id: 'ruh-sulay',
    name: { en: 'Riyadh, Al Sulay', ar: 'الرياض، السلي' },
    temps: ['dry', 'ambient'],
  },
  {
    id: 'jed-khumra',
    name: { en: 'Jeddah, Al Khumra', ar: 'جدة، الخمرة' },
    temps: ['dry', 'ambient', 'chilled'],
  },
  {
    id: 'dmm-second',
    name: { en: 'Dammam, Second Industrial City', ar: 'الدمام، المدينة الصناعية الثانية' },
    temps: ['chilled', 'frozen'],
  },
];

export const SKUS: Sku[] = [
  {
    id: 'dat-suk-3',
    code: 'DAT-SUK-3',
    name: { en: 'Sukkari dates, 3 kg box', ar: 'تمر سكري، كرتون ٣ كجم' },
    temp: 'ambient',
    unitsPerPallet: 60,
  },
  {
    id: 'dat-khl-1',
    code: 'DAT-KHL-1',
    name: { en: 'Khalas dates, 1 kg box', ar: 'تمر خلاص، علبة ١ كجم' },
    temp: 'ambient',
    unitsPerPallet: 120,
  },
  {
    id: 'cof-khw-1',
    code: 'COF-KHW-1',
    name: { en: 'Khawlani coffee beans, 1 kg', ar: 'بن خولاني، ١ كجم' },
    temp: 'dry',
    unitsPerPallet: 200,
  },
  {
    id: 'crd-250',
    code: 'CRD-250',
    name: { en: 'Green cardamom, 250 g', ar: 'هيل أخضر، ٢٥٠ جم' },
    temp: 'dry',
    unitsPerPallet: 480,
  },
  {
    id: 'cup-12',
    code: 'CUP-12OZ',
    name: { en: 'Paper cups 12 oz, carton of 1,000', ar: 'أكواب ورقية ١٢ أونصة، كرتون ١٠٠٠' },
    temp: 'dry',
    unitsPerPallet: 40,
  },
  {
    id: 'lbn-1l',
    code: 'LBN-1L',
    name: { en: 'Fresh laban 1 L, crate of 12', ar: 'لبن طازج ١ لتر، صندوق ١٢' },
    temp: 'chilled',
    unitsPerPallet: 48,
  },
  {
    id: 'crm-500',
    code: 'CRM-500',
    name: { en: 'Cooking cream 500 ml, case of 12', ar: 'كريمة طبخ ٥٠٠ مل، كرتون ١٢' },
    temp: 'chilled',
    unitsPerPallet: 64,
  },
  {
    id: 'sam-40',
    code: 'SAM-40',
    name: { en: 'Frozen sambousa, bag of 40', ar: 'سمبوسة مجمدة، كيس ٤٠ حبة' },
    temp: 'frozen',
    unitsPerPallet: 90,
  },
];

export const SUPPLIERS: Supplier[] = [
  { id: 'qassim-dates', name: { en: 'Qassim Date Farms', ar: 'مزارع القصيم للتمور' } },
  { id: 'jazan-coffee', name: { en: 'Jazan Highland Coffee', ar: 'بن جازان الجبلي' } },
  { id: 'gulf-pack', name: { en: 'Gulf Packaging Factory', ar: 'مصنع الخليج للتغليف' } },
  { id: 'eastern-dairy', name: { en: 'Eastern Province Dairy', ar: 'ألبان المنطقة الشرقية' } },
];

export function byId<T extends { id: string }>(list: T[], id: string): T {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`Unknown id ${id}`);
  return found;
}

export const sku = (id: string) => byId(SKUS, id);
export const warehouse = (id: string) => byId(WAREHOUSES, id);
export const supplier = (id: string) => byId(SUPPLIERS, id);
