export type Lang = 'en' | 'ar';

/** A string in both portal languages. */
export type Bi = { en: string; ar: string };

/** Sirdab's four storage temperature classes. */
export type Temp = 'dry' | 'ambient' | 'chilled' | 'frozen';

export type Status =
  | 'scheduled'
  | 'in_transit'
  | 'arrived'
  | 'under_qc'
  | 'needs_review'
  | 'recount'
  | 'received'
  | 'put_away'
  | 'cancelled';

export type Transport = 'sirdab' | 'own';

export interface Warehouse {
  id: string;
  name: Bi;
  temps: Temp[];
}

export interface Sku {
  id: string;
  code: string;
  name: Bi;
  temp: Temp;
  unitsPerPallet: number;
}

export interface Supplier {
  id: string;
  name: Bi;
}

/** What the warehouse will find when it counts a line. Demo only: drives the simulated count. */
export interface PlannedCount {
  received: number;
  damaged: number;
  /** Units found on a recount after the merchant disputes. */
  recountFound?: number;
}

export interface Line {
  skuId: string;
  expected: number;
  received?: number;
  damaged?: number;
  plan?: PlannedCount;
}

export type EventKind =
  | 'created'
  | 'in_transit'
  | 'arrived'
  | 'qc_started'
  | 'counted'
  | 'accepted'
  | 'disputed'
  | 'recounted'
  | 'received'
  | 'put_away'
  | 'cancelled';

export interface InboundEvent {
  at: string;
  kind: EventKind;
  by: 'you' | 'warehouse';
  /** Free text from a person, or a bilingual note in the sample data. */
  note?: string | Bi;
}

export interface Inbound {
  id: string;
  ref: string;
  supplierId: string;
  warehouseId: string;
  temp: Temp;
  arrival: { date: string; slot: string };
  transport: Transport;
  lines: Line[];
  status: Status;
  events: InboundEvent[];
}
