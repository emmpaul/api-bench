import type Big from 'big.js';

export type SessionKind = 'card' | 'voucher';
export type OrderStatus = 'pending' | 'confirmed' | 'declined';

export interface Refusal<Outcome extends string> {
  outcome: Outcome;
}

export type EnteredCode =
  | {
      outcome: 'ok';
      token: string;
      kind: SessionKind;
      balance: Big | null;
      expires_at: Date;
    }
  | Refusal<'refused' | 'limited'>;

export type SessionBalance =
  | { outcome: 'ok'; catalog_id: number; balance: Big | null }
  | Refusal<'unknown_session'>;

export interface SavedCart {
  outcome: 'ok' | 'unknown_session' | 'wrong_kind' | 'product_unavailable';
}

export type StartedOrder =
  | {
      outcome: 'held' | 'locked' | 'replay';
      order_number: string;
      credit_amount: Big;
    }
  | Refusal<
      'unknown_session' | 'wrong_kind' | 'cart_empty' | 'product_unavailable'
    >;

export interface OpenOrder {
  order_number: string;
  credit_amount: Big;
}

export interface SettledOrder {
  outcome:
    | 'confirmed'
    | 'released'
    | 'declined'
    | 'amount_mismatch'
    | 'not_pending'
    | 'unknown_order';
}

export interface ReceiptRow {
  outcome: 'ok';
  order_number: string;
  status: OrderStatus;
  subtotal: Big;
  tax1_code: string;
  tax1_rate: Big;
  tax1_amount: Big;
  tax2_code: string;
  tax2_rate: Big;
  tax2_amount: Big;
  total: Big;
  gift_amount: Big;
  credit_amount: Big;
  product_id: number;
  quantity: number;
  unit_price: Big;
  line_total: Big;
}

export type BookedVoucher =
  | {
      outcome: 'booked' | 'replay';
      booking_number: string;
      supplier_code: string;
      on_date: string | null;
    }
  | Refusal<
      | 'already_booked'
      | 'refused'
      | 'no_code'
      | 'wrong_kind'
      | 'unknown_session'
    >;
