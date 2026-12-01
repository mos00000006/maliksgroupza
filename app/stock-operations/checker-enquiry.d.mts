export type EnquiryLine={productId:number;code:string;name:string;branch:string;requiredMilli:number;recordedMilli:number|null;checkedAt:string};
export function availability(branch:{ledger_active:number;qty_milli:number|null},need:number):'unknown'|'zero'|'enough'|'short';
export function upsertEnquiry(lines:EnquiryLine[],line:EnquiryLine):EnquiryLine[];
export function enquiryText(lines:EnquiryLine[],origin:string):string;
