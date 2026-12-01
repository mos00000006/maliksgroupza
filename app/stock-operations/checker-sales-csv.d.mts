import type {SalesLine} from '../api/stock-operations/checker-sales.mjs';
export function salesHeader(period:string):string;
export function parseSalesCsv(text:string,period:string):SalesLine[];
