import type { DriverDecimal } from '#services/money'

export interface Refusal<Outcome extends string> {
  outcome: Outcome
}

export type EnteredCode =
  | {
      outcome: 'ok'
      token: string
      kind: 'card' | 'voucher'
      balance: DriverDecimal | null
      expires_at: Date
    }
  | Refusal<'refused' | 'limited'>

export type SessionBalance =
  { outcome: 'ok'; catalog_id: number; balance: DriverDecimal | null } | Refusal<'unknown_session'>

export type SavedCart = Refusal<'ok' | 'unknown_session' | 'wrong_kind' | 'product_unavailable'>

export type StartedOrder =
  | {
      outcome: 'held' | 'locked' | 'replay'
      order_number: string
      credit_amount: DriverDecimal
    }
  | Refusal<'unknown_session' | 'wrong_kind' | 'cart_empty' | 'product_unavailable'>

export interface OpenOrder {
  order_number: string
  credit_amount: DriverDecimal
}

export type SettledOrder = Refusal<
  'confirmed' | 'released' | 'declined' | 'amount_mismatch' | 'not_pending' | 'unknown_order'
>

export interface ReceiptRow {
  outcome: 'ok'
  order_number: string
  status: 'pending' | 'confirmed' | 'declined'
  subtotal: DriverDecimal
  tax1_code: string
  tax1_rate: DriverDecimal
  tax1_amount: DriverDecimal
  tax2_code: string
  tax2_rate: DriverDecimal
  tax2_amount: DriverDecimal
  total: DriverDecimal
  gift_amount: DriverDecimal
  credit_amount: DriverDecimal
  product_id: number
  quantity: number
  unit_price: DriverDecimal
  line_total: DriverDecimal
}

export type BookedVoucher =
  | {
      outcome: 'booked' | 'replay'
      booking_number: string
      supplier_code: string
      on_date: Date | null
    }
  | Refusal<'already_booked' | 'refused' | 'no_code' | 'wrong_kind' | 'unknown_session'>
