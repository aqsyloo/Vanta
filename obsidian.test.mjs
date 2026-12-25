import {test} from 'node:test';
import assert from 'node:assert/strict';
import {review22} from './src/clean22.ts';
import {canSleep} from './src/alpha.ts';
const tab = (id,extra={})=>({id,space:0,url:"https://site.test/a",...extra});
const eligible=t=>canSleep({...t,pending:false},[1],["https://keep.test"],[{id:2}]);
test("Clean retains a protected copy even if it is listed last",()=>{
 const items=[tab(3),tab(4,{pending:true}),tab(5,{pin:true}),tab(6,{activity:2}),tab(1),tab(2),
 tab(7,{protected:true}),tab(8,{playing:true}),tab(9,{detached:true}),tab(10,{busy:true})];
 const result=review22(items,eligible,new Map(items.map(t=>[t.id,0])),1800000);
 assert.deepEqual(result,{duplicates:[3,4],inactive:[3,4]});
 items[0].playing=true;
 assert.deepEqual(review22(items,eligible,new Map(),1800000).duplicates,[4]);
});
test("Separate spaces, different fragments and unknown idle times stay independent",()=>{
 const list=[tab(3),tab(4,{space:3}),tab(5,{url:"https://site.test/a#b"}),tab(6,{url:"https://keep.test/"}),tab(7,{url:""})];
 assert.deepEqual(review22(list,eligible,new Map([[3,10],[4,11],[6,0]]),1800010),{duplicates:[],inactive:[3]});
});
test("1,000 matches retain one copy and preserve order",()=>{
 const list=Array.from({length:1000},(_,i)=>tab(i+3));
 assert.deepEqual(review22(list,eligible,new Map(),0).duplicates,list.slice(1).map(t=>t.id));
});
