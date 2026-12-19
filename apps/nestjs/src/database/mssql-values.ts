import Big from 'big.js';
import mssql from 'mssql';

const toDecimal = (value: number | null) =>
  value === null ? null : new Big(value);

const toCalendarDate = (value: Date | null) =>
  value === null ? null : value.toISOString().slice(0, 10);

export function registerExactValueHandlers() {
  mssql.valueHandler.set(mssql.TYPES.Decimal, toDecimal);
  mssql.valueHandler.set(mssql.TYPES.Numeric, toDecimal);
  mssql.valueHandler.set(mssql.TYPES.Date, toCalendarDate);
}
