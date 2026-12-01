// Treat scans as data, never as links or commands. Preserve leading zeroes.
export function scanCode(raw){
 if(typeof raw!=='string')return null;
 const code=raw.trim();
 if(!code||code.length>80||/[\u0000-\u001f\u007f]/.test(code)||/^(?:[a-z][a-z0-9+.-]*:\/\/|www\.)/i.test(code))return null;
 return code;
}
export const scanFormats=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code','data_matrix'];
export function stopCamera(stream){stream?.getTracks().forEach(track=>track.stop());}
