'use client';
import {useEffect,useRef,useState} from 'react';
import {scanCode,scanFormats,stopCamera} from './checker-scan.mjs';
import styles from './stock-checker.module.css';
type Detector={detect(source:HTMLVideoElement):Promise<{rawValue:string}[]>};
type DetectorConstructor={new(options:{formats:string[]}):Detector;getSupportedFormats?:()=>Promise<string[]>};
export default function CheckerCamera({onScan,onClose}:{onScan:(code:string)=>void;onClose:()=>void}){
 const video=useRef<HTMLVideoElement>(null),callbacks=useRef({onScan,onClose});
 const [message,setMessage]=useState('Starting rear camera…'),[failed,setFailed]=useState(false);
 useEffect(()=>{callbacks.current={onScan,onClose};},[onScan,onClose]);
 useEffect(()=>{
  let closed=false,stream:MediaStream|null=null,timer:ReturnType<typeof setTimeout>|undefined;
  const element=video.current;
  function release(){closed=true;if(timer!==undefined)clearTimeout(timer);stopCamera(stream);stream=null;if(element)element.srcObject=null;}
  function fail(text:string){if(closed)return;release();setFailed(true);setMessage(text);}
  async function start(){
   const Constructor=(window as unknown as {BarcodeDetector?:DetectorConstructor}).BarcodeDetector;
   if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){fail('Camera scanning requires HTTPS and a supported browser. Enter the code manually.');return;}
   if(!Constructor){fail('This browser does not support camera barcode detection. Enter the code manually or use a USB/Bluetooth scanner.');return;}
   try{
    const supported=Constructor.getSupportedFormats?await Constructor.getSupportedFormats():scanFormats;
    if(closed)return;
    const formats=scanFormats.filter(f=>supported.includes(f));
    if(!formats.length){fail('No supported barcode formats are available. Enter the code manually.');return;}
    const detector=new Constructor({formats});
    const incoming=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if(closed){stopCamera(incoming);return;}
    stream=incoming;
    if(!element){fail('Camera preview unavailable. Enter the code manually.');return;}
    element.srcObject=stream;await element.play();if(closed)return;
    setMessage('Hold one barcode or product-code QR inside the frame.');
    async function tick(){
     if(closed||!element)return;
     try{
      if(element.readyState>=2){
       const hits=await detector.detect(element);if(closed)return;
       const values=[...new Set(hits.map(h=>scanCode(h.rawValue)).filter((v):v is string=>v!==null))];
       if(values.length===1){release();callbacks.current.onScan(values[0]);return;}
       if(hits.length)setMessage(values.length>1?'More than one code detected. Show only one barcode.':'Unsupported QR content. Scan a product code or enter it manually.');
      }
     }catch{fail('Barcode detection failed. Enter the code manually or reopen the camera.');return;}
     if(!closed)timer=setTimeout(()=>void tick(),200);
    }
    void tick();
   }catch(e){if(closed)return;fail(e instanceof DOMException&&e.name==='NotAllowedError'?'Camera permission denied. Allow camera access in browser settings or enter the code manually.':'Camera could not start. Check camera access or enter the code manually.');}
  }
  function onPageHide(){release();callbacks.current.onClose();}
  window.addEventListener('pagehide',onPageHide);
  void start();
  return()=>{window.removeEventListener('pagehide',onPageHide);release();};
 },[]);
 return <section className={styles.camera} aria-label="Barcode scanner"><div className={styles.heading}><h3>Scan product barcode</h3><button type="button" onClick={onClose}>Close camera</button></div>{!failed&&<div className={styles.preview}><video ref={video} autoPlay muted playsInline aria-label="Live barcode camera"/><div className={styles.scanGuide} aria-hidden="true"/></div>}<p role="status">{message}</p></section>;
}
