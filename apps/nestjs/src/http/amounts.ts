import type Big from 'big.js';

export const formatMoney = (amount: Big) => amount.toFixed(2);

export const formatRate = (rate: Big) => rate.toFixed(5);
