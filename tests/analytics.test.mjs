import {test} from 'node:test';
import assert from 'node:assert/strict';
import {archiveDeliveredOrder,makeAnalytics} from '../server/analytics.js';
const date=new Date('2026-12-22T12:00:00Z');
const order={id:'1',reference:'GP-1',status:'delivered',createdAt:'2025-12-24T00:00:00Z',deliveredAt:'2026-01-31T20:00:00Z',total:200,slipAmount:175.5,lines:[{qty:2},{qty:3}],customer:{phone:'secret'}};
test('uses delivery month in IST and final slip amount, not pending or cancelled enquiries',()=>{
 const a=makeAnalytics([order,{...order,id:'2',reference:'GP-2',status:'pending'},{...order,id:'3',reference:'GP-3',status:'cancelled'}],[],date);
 const y=a.years.find(y=>y.year===2026);
 assert.equal(y.months[0].orders,0);assert.deepEqual(y.months[1],{month:2,orders:1,units:5,revenuePaise:17550});
 assert.equal(y.orders,1);assert.equal(a.active.pending,1);assert.equal(a.active.revenuePaise,17550);
});
test('archives preserve totals without personal data, and duplicate records are not double-counted',()=>{
 const arc=archiveDeliveredOrder(order);
 assert.deepEqual(arc,{id:'GP-1',deliveredAt:order.deliveredAt,units:5,amountPaise:17550});
 assert.deepEqual(makeAnalytics([order],[arc],date).years,makeAnalytics([],[arc],date).years);
});
test('zero edited slip, legacy date fallback, cross-year history and empty year',()=>{
 const historic={...order,reference:'GP-4',slipAmount:0,deliveredAt:null,updatedAt:'2025-12-31T17:00:00Z'};
 const a=makeAnalytics([historic],[],date);
 assert.equal(a.years[0].year,2026);assert.equal(a.years[0].orders,0);assert.equal(a.years[1].months[11].orders,1);assert.equal(a.years[1].revenuePaise,0);
});
