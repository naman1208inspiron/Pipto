import assert from "node:assert/strict"
import {stats,restoreHabits,meets} from "./src/habits.mjs"
const item={id:crypto.randomUUID(),name:"Example",style:1,goal:0,build:false,logs:{}}
for(const [i,n] of [1,0,0,null,2,0,0].entries()){
 if(n!==null)item.logs["2026-03-"+String(i+5).padStart(2,"0")]={n,cue:"Stress",note:""}
}
const s=stats(item,"2026-03-11",7)
assert.equal(s.days[0],"2026-03-05")
assert.equal(s.total,3)
assert.equal(s.logged,6)
assert.equal(s.met,4)
assert.equal(s.best,2)
assert.equal(s.run,2)
assert.deepEqual(s.cues,[["Stress",2]])
assert.equal(stats(item,"2026-03-08",7).run,0)
assert.equal(stats({...item,build:true,goal:2},"2026-03-11",7).met,1)
assert(!meets(item,undefined))
assert.deepEqual(restoreHabits([item]),[item])
assert.deepEqual(restoreHabits(),[])
assert.throws(()=>restoreHabits([item,item]))
assert.throws(()=>restoreHabits([{...item,style:99}]))
assert.throws(()=>restoreHabits([{...item,logs:{"2026-02-29":{n:1,cue:"",note:""}}}]))
assert.equal(stats(item,"2024-03-01",2).days[0],"2024-02-29")
assert.equal(stats(item,"2027-01-01",2).days[0],"2026-12-31")
console.log("PASS habit dates, missing days, goals, runs, context and import validation",process.env.TZ)
