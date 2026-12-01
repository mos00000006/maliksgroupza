import test from 'node:test';
import assert from 'node:assert/strict';
import {availability,upsertEnquiry,enquiryText} from '../app/stock-operations/checker-enquiry.mjs';
const base={productId:1,code:'CEM',name:'Cement',branch:'A',requiredMilli:3000,recordedMilli:0,checkedAt:'2026-12-01T09:00:00Z'};
test('inactive and missing balances are unknown even when stale stock exists',()=>{assert.equal(availability({ledger_active:0,qty_milli:8000},3000),'unknown');assert.equal(availability({ledger_active:1,qty_milli:null},3000),'unknown');});
test('zero, short and sufficient stock remain distinct',()=>{for(const [qty,expected] of [[0,'zero'],[2000,'short'],[3000,'enough'],[5000,'enough']])assert.equal(availability({ledger_active:1,qty_milli:qty},3000),expected);});
test('basket updates a product/branch pair without duplicating and preserves other branches',()=>{const a=upsertEnquiry([],base);const b=upsertEnquiry(a,{...base,branch:'B'});const c=upsertEnquiry(b,{...base,requiredMilli:5000});assert.equal(c.length,2);assert.equal(c[0].requiredMilli,5000);assert.equal(a[0].requiredMilli,3000);});
test('enquiry text preserves unknown versus zero, source branch and snapshot, without promising stock',()=>{const t=enquiryText([base,{...base,branch:'B',recordedMilli:null}],'Origin');assert.match(t,/Requesting branch: Origin/);assert.match(t,/Recorded: 0/);assert.match(t,/Recorded: Unknown/);assert.match(t,/not a reservation or transfer/);assert.match(t,/2026-12-01T09:00:00Z/);});
