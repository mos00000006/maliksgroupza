export type SalesLine={catalogue_code:string;supplier:string;months:number[]};
export type SalesMapped=SalesLine&{catalogue_product_id:number;name:string};
export function latestClosedMonth(now?:number):string;
export function reportMonths(end:string):string[];
export function validateSales(body:Record<string,unknown>,now?:number):{period:string;source:string;lines:SalesLine[]};
export function resolveSales(lines:SalesLine[],matches:{line_index:number;id:number;code:string;name:string}[]):SalesMapped[];
export const salesMappingSql:string,salesInsertSql:string,salesRowsSql:string,salesSummarySql:string,salesRedistributeSql:string,salesFilters:string[];
export function salesBindings(period:string,branches:string[],id:number,current:boolean,q?:string,category?:string,supplier?:string):(string|number)[];
export function redistribution(rows:{branch_name:string;qty_milli:number|null;excess_milli:number|null;reorder_milli:number|null}[],destination:string):{branch_name:string;qty_milli:number|null;excess_milli:number|null;suggested_milli:number}[];

export const salesOpenPoSql:string;
