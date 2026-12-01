export const replenishmentRowsSql:string;
export const replenishmentBindings:(branch:string,q:string,category:string,offset:number)=>Array<string|number>;
export const isRetailReplenishment:(name:string,type:string)=>boolean;
export function validateReplenishmentLines(value:unknown):{product_id:number;qty_milli:number}[];
export const createReplenishmentSql:string;
export const createReplenishmentLinesSql:string;
