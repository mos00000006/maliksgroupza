export const monitorSummarySql:string,monitorRowsSql:string,saveMinimumSql:string;
export const monitorStatuses:string[];
export function monitorBindings(branch:string,q:string,category:string):string[];
export function validMinimum(value:unknown):boolean;
