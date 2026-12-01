import type {SalesLine} from '../api/stock-operations/checker-sales.mjs';
export const MAX_SALES_ROWS:number;
export function parseSalesRows(rows:unknown[][],period:string):SalesLine[];
export function parseBulkSalesCsv(text:string,period:string):SalesLine[];
export function batches(lines:SalesLine[]):SalesLine[][];
export type Policy={leadDays:number;safetyDays:number;reviewDays:number;pack:number};
export const defaultPolicy:Policy;
export function policyValid(p:Policy):boolean;
export function purchasingPlan(row:{qty_milli:number|null;total_milli:number;negative_months:number;open_count:number;po_count?:number},p:Policy,current:boolean,poChecked:boolean,manualPoReview?:boolean):{monthly:number;coverage:number|null;min:number|null;max:number|null;excess:number|null;qty:number|null;reason:string};
