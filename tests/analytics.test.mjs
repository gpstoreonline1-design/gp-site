import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeAnalytics} from '../server/analytics.js';
const date=new Date('2026-12-22T12:00:00Z');
const order={id:'1',reference:'GP-1',status:'delivered',createdAt:'2025-12-24T00:00:00Z',deliveredAt:'2026-01-31T20:00:00Z',total:200,slipAmount:175.5,lines:[{qty:2},{qty:3}],customer:{phone:'secret'}};
test('uses delivery month in IST and final slip amount, not pending or cancelled enquiries',()=>{
 const a=makeAnalytics([order,{...order,id:'2',reference:'GP-2',status:'pending'},{...order,id:'3',reference:'GP-3',status:'cancelled'}],[],date);
 const y=a.years.find(y=>y.year===2026);
 assert.equal(y.months[0].orders,0);assert.deepEqual(y.months[1],{month:2,orders:1,units:5,revenuePaise:17550,returnedOrders:0,returnedUnits:0,returnedPaise:0});
 assert.equal(y.orders,1);assert.equal(a.active.pending,1);assert.equal(a.active.revenuePaise,17550);
});
test('legacy deleted archives never re-enter sales; returned orders reverse the original delivery month',()=>{
 const arc={id:'GP-1',deliveredAt:order.deliveredAt,units:5,amountPaise:17550};
 const deleted=makeAnalytics([],[arc],date);
 assert.equal(deleted.years[0].orders,0);assert.equal(deleted.years[0].revenuePaise,0);
 const returned={...order,status:'returned',returnedAt:'2026-03-15T00:00:00Z'};
 const a=makeAnalytics([returned],[arc],date),year=a.years[0],month=year.months[1];
 assert.equal(year.orders,0);assert.equal(year.units,0);assert.equal(year.revenuePaise,0);
 assert.equal(month.returnedOrders,1);assert.equal(month.returnedPaise,17550);assert.equal(month.returnedUnits,5);
 assert.equal(year.months[2].returnedOrders,0);
 const remaining={...order,id:'5',reference:'GP-5',total:200,slipAmount:200};
 const mixed=makeAnalytics([returned,remaining],[],date).years[0];
 assert.equal(mixed.orders,1);assert.equal(mixed.revenuePaise,20000);assert.equal(mixed.returnedPaise,17550);
});
test('packed is open, undelivered returns do not reverse nonexistent sales, and cancelled orders are excluded entirely',()=>{
 const records=[
  {...order,id:'packed',status:'packed',total:300,slipAmount:300},
  {...order,id:'returned-in-transit',status:'returned',deliveredAt:null,returnedAt:'2026-02-01T00:00:00Z'},
  {...order,id:'cancelled',status:'cancelled'},
 ];
 const a=makeAnalytics(records,[],date);
 assert.deepEqual(a.active,{pending:0,confirmed:0,packed:1,shipped:0,revenuePaise:30000});
 assert.equal(a.years[0].revenuePaise,0);assert.equal(a.years[0].returnedOrders,0);
});
test('zero edited slip, legacy date fallback, cross-year history and empty year',()=>{
 const historic={...order,reference:'GP-4',slipAmount:0,deliveredAt:null,updatedAt:'2025-12-31T17:00:00Z'};
 const a=makeAnalytics([historic],[],date);
 assert.equal(a.years[0].year,2026);assert.equal(a.years[0].orders,0);assert.equal(a.years[1].months[11].orders,1);assert.equal(a.years[1].revenuePaise,0);
});
