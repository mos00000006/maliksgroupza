// Group-wide trading information requires the explicit Full company scope.
// Only these three roles may hold that scope under the Hub team-management policy.
export function canViewBranchIntelligence(role: string, accessScope: string) {
  return accessScope === "Full company" && ["Owner / Admin", "Developer / Technical Admin", "Executive / EXCO"].includes(role);
}
export const periods = ["Daily","Weekly","Monthly","Yearly"] as const;
export type Period = typeof periods[number];
export function isPeriod(value: string): value is Period {
  return (periods as readonly string[]).includes(value);
}
export function southAfricaDate(now: Date = new Date()) {
  // South Africa observes UTC+02:00 throughout the year.
  return new Date(now.getTime() + 7200000).toISOString().slice(0,10);
}
export function validDate(value:string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
}
export function reportingWindow(period:Period, date:string, today:string) {
  if(!validDate(date)||!validDate(today)||date>today||date<"2000-01-01") throw Error("Select a valid reporting date, no later than today.");
  const d=new Date(date+"T00:00:00Z");
  const year=d.getUTCFullYear(),month=d.getUTCMonth();
  const iso=(x:Date)=>x.toISOString().slice(0,10);
  let start=date,end=date;
  if(period==="Weekly") {
    const first=new Date(d);first.setUTCDate(first.getUTCDate()-(first.getUTCDay()+6)%7);
    const last=new Date(first);last.setUTCDate(last.getUTCDate()+6);
    start=iso(first);end=iso(last);
  } else if(period==="Monthly") {
    start=iso(new Date(Date.UTC(year,month,1)));end=iso(new Date(Date.UTC(year,month+1,0)));
  } else if(period==="Yearly") {
    start=year+"-01-01";end=year+"-12-31";
  }
  return {start,end:end>today?today:end,periodEnd:end,today};
}
export function safeCsvCell(value:unknown) {
  const text=String(value??"");
  return '"'+(/^[\s]*[=+\-@\t\r]/.test(text)?"'"+text:text).replaceAll('"','""')+'"';
}
