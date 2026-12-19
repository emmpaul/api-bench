import Big from 'big.js'

declare const driverDecimal: unique symbol

export interface DriverDecimal {
  readonly [driverDecimal]: true
}

export const exactDecimal = (value: DriverDecimal) => new Big(String(value))

export const formatMoney = (amount: Big) => amount.toFixed(2)

export const formatRate = (rate: Big) => rate.toFixed(5)
