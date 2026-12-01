export type ExternalLine={external_code:string;catalogue_code:string;qty_milli:number};
export type ExternalMapped=ExternalLine&{catalogue_product_id:number;name:string};
export function validateExternal(body:Record<string,unknown>,now?:number):{source:string;external_branch:string;as_of:string;lines:ExternalLine[]};
export function resolveExternal(lines:ExternalLine[],matches:{line_index:number;id:number;code:string;name:string}[]):ExternalMapped[];
export const externalMappingSql:string, insertExternalLinesSql:string, externalLookupSql:string;
