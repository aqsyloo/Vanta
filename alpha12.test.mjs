import test from "node:test";
import assert from "node:assert/strict";
import {cap41,traffic41} from "./src/budget41.ts";
test("CPU cap is opt-in and Gaming Boost restores the chosen limit",()=>{
  for(const value of [undefined,null,0,-1,1,100,20.5,"20",Infinity])assert.equal(cap41(value,false),0);
  for(const limit of [10,20,35,50]){
    assert.equal(cap41(limit,true),10);
    assert.equal(cap41(limit,false),limit);
  }
});
test("Traffic sums only measured tabs once per renderer, zero differs from missing",()=>{
  const sizes={1:0,2:340,3:90,4:Infinity,5:-1,6:2**40+1};
  assert.equal(traffic41([1],sizes),0);
  assert.equal(traffic41([2,2,3],sizes),430);
  assert.equal(traffic41([4,5,6,7],sizes),undefined);
});
