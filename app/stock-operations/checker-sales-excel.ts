import {parseSalesRows} from './checker-purchasing.mjs';
import {reportMonths} from '../api/stock-operations/checker-sales.mjs';
type Sheet=Record<string,unknown>&{'!ref'?:string};
type Book={SheetNames:string[];Sheets:Record<string,Sheet>};
type Excel={read(data:Uint8Array,options:Record<string,unknown>):Book;write(book:Book,options:Record<string,unknown>):ArrayBuffer;utils:{sheet_to_json<T>(sheet:Sheet,options:Record<string,unknown>):T[];decode_range(ref:string):{s:{r:number;c:number};e:{r:number;c:number}};aoa_to_sheet(rows:unknown[][]):Sheet;book_new():Book;book_append_sheet(book:Book,sheet:Sheet,name:string):void}};
const excel=()=>{const url='/price-tag-assets/xlsx.mjs';return import(/* @vite-ignore */ url) as Promise<Excel>;};
export async function readSalesExcel(file:File,period:string){
 if(file.size>5*1024*1024)throw Error('Choose a workbook below 5 MB.');
 const x=await excel(),book=x.read(new Uint8Array(await file.arrayBuffer()),{type:'array',sheetRows:2002});
 if(book.SheetNames.length!==1)throw Error('Use a single worksheet in the sales template.');
 const sheet=book.Sheets[book.SheetNames[0]];if(!sheet?.['!ref'])throw Error('Empty worksheet.');
 const range=x.utils.decode_range(typeof sheet['!fullref']==='string'?sheet['!fullref']:sheet['!ref']);if(range.s.r!==0||range.s.c!==0||range.e.r>2000||range.e.c>14)throw Error('Use headers in A1:O1 and up to 2000 data rows.');
 // Formatted text preserves product code leading zeros. Formula cells are rejected.
 for(const [k,v] of Object.entries(sheet)){if(!k.startsWith('!')&&v&&typeof v==='object'&&'f' in v)throw Error('Replace formulas with their values before importing.');}
 const rows=x.utils.sheet_to_json<unknown[]>(sheet,{header:1,raw:true,defval:'',blankrows:false});
 const formatted=x.utils.sheet_to_json<unknown[]>(sheet,{header:1,raw:false,defval:'',blankrows:false});
 return parseSalesRows(rows.map((r,i)=>i===0?r:[formatted[i]?.[0],r[1],...r.slice(2)]),period);
}
export async function downloadSalesExcel(period:string){const x=await excel(),b=x.utils.book_new();x.utils.book_append_sheet(b,x.utils.aoa_to_sheet([['catalogue_code','supplier',...reportMonths(period)]]),'Sales movements');const data=x.write(b,{type:'array',bookType:'xlsx'});const url=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download=`sales-${period}-template.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
