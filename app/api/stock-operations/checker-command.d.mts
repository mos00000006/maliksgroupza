export const commandSummarySql:string,commandRowsSql:string,countSummarySql:string,supplierExceptionsSql:string,commandFilters:string[];
export function commandBindings(branches:string[],period:string,now:string,category?:string):(string|number)[];
export function validReference(v:unknown):v is string;
export function validCost(v:unknown):v is number;
export function validSupplier(v:unknown):v is string;
export function validPolicy(p:Record<string,unknown>):boolean;
