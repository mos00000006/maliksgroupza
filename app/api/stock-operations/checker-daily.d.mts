export const dailyChecks: readonly {key:string;title:string}[];
export const workKinds:string[],workStatuses:string[],workInsertSql:string,workRowsSql:string,workSummarySql:string,workUpdateSql:string,cycleEvidenceSql:string;
export function sastDay(date?:Date):string;
export function validDay(v:unknown):v is string;
export function workText(v:unknown,min:number,max:number):v is string;
export function workActions(row:{assignee:string;submitted_by:string;status:string},email:string,manager:boolean,write:boolean):string[];
export function workBindings(branches:string[],day:string,assignee?:string):string[];
