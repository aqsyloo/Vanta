import test from "node:test";
import assert from "node:assert/strict";
import {damp,proximity,rest,tabLens} from "./src/lumenMotion.ts";

test("Retargeting a glass tab retains its position and velocity, then stops exactly",()=>{
  const start={left:rest(0),width:rest(154)};
  const live=tabLens(start,360,182,72,225);
  assert(live.left.v>0 && live.left.x>0 && live.left.x<360);
  assert.deepEqual(tabLens(live,44,138,0,210),live);
  const next=tabLens(live,44,138,.001,210);
  assert(Math.abs((next.left.x-live.left.x)/.001-live.left.v)<.001);
  assert.deepEqual(tabLens(live,44,138,210,210),{left:rest(44),width:rest(138)});
  assert.deepEqual(tabLens(live,44,138,1,0),{left:rest(44),width:rest(138)});
});

test("Dock response is symmetric, local and independent of refresh rate",()=>{
  assert.equal(proximity(0),1);
  assert.equal(proximity(-40),proximity(40));
  assert.equal(proximity(145),0);
  for(const hz of [60,120,144]){
    let point=rest(0);
    for(let i=0;i<hz;i++){
      point=damp(point,1,1000/hz,170);
      assert(point.x>=0 && point.x<=1);
    }
    assert(Math.abs(1-point.x)<1e-10);
  }
});
