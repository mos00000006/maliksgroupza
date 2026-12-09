import assert from "node:assert/strict";
const { chromium }=await import(process.env.HUB_PLAYWRIGHT_MODULE || "playwright");
const base=process.env.HUB_BROWSER_BASE||"http://127.0.0.1:5173";
const url=new URL(base);
assert.equal(url.protocol,"http:");
assert.ok(["127.0.0.1","localhost"].includes(url.hostname),"Local-only browser tests; never point at production.");
const browser=await chromium.launch({headless:true});
try{
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    const context=await browser.newContext({viewport,serviceWorkers:"block"});
    const page=await context.newPage();
    await page.addInitScript(()=>sessionStorage.setItem("powerbuild-onboarding-dismissed","1"));
    await page.goto(base,{waitUntil:"domcontentloaded",timeout:60000});
    await page.getByRole("heading",{name:"PowerBuild Group Performance",exact:true}).waitFor({timeout:60000});
    await page.getByRole("button",{name:"Refresh",exact:true}).waitFor();
    await page.getByRole("button",{name:"Refresh",exact:true}).click({trial:true});
    await page.route("**/api/pnl",route=>route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Synthetic outage"})}));
    await page.getByRole("button",{name:"Refresh",exact:true}).click();
    await page.getByText("Some data is unavailable. Figures from failed sources are hidden.",{exact:true}).waitFor({timeout:30000});
    assert.equal(await page.getByText("Reported turnover",{exact:true}).count(),0,"Failed financial figures must not be rendered");
    await context.close();
    console.log("Browser executive outage scenario passed: "+viewport.width+"px.");
  }
}finally{await browser.close();}
