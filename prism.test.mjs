import test from "node:test";
import assert from "node:assert/strict";
import { scheduledEnd } from "./src/prism.ts";

const at = (hours,minutes=0,day=10)=>new Date(2026,1,day,hours,minutes);
test("Focus follows inclusive start and exclusive end in local time",()=>{
  assert.equal(scheduledEnd("09:00","10:30",at(8,59)),0);
  assert.equal(scheduledEnd("09:00","10:30",at(9)),+at(10,30));
  assert.equal(scheduledEnd("09:00","10:30",at(10,30)),0);
});
test("Overnight Focus resumes after midnight and ends on the right date",()=>{
  assert.equal(scheduledEnd("23:45","06:10",at(23,51)),+at(6,10,11));
  assert.equal(scheduledEnd("23:45","06:10",at(2)),+at(6,10));
  assert.equal(scheduledEnd("23:45","06:10",at(22,4)),0);
});
test("Equal or invalid times never lock a site",()=>{
  for(const time of ["09:00","09:60","9:00","24:00",""]) assert.equal(scheduledEnd(time,"09:00",at(5)),0);
});
