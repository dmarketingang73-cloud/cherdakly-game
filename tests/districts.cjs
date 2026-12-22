// Run with Node from the project root. Exercise the real LAN simulation without a browser.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
global.self=global;
global.setInterval=()=>{};
const source=fs.readFileSync('room-worker.js','utf8');
const exportsLine='return {members,connect,disconnect,receive,step,snapshot}';
const hooks='services,streetsAI,departments,serviceDrive,sendResponse,response,blocked,places,policyData,applyPolicy,changePact,treasury,treaties,opponent,streetStep,businesses,districts,businessArena,finishFight,pointFor,campaign,trafficStep,sectors,createMatch,economyTick,revenue,upgradeBusiness,friendly,streetPriority';
vm.runInThisContext(source.replace(exportsLine,exportsLine.slice(0,-1)+','+hooks+'}'),{filename:'simulation.js'});
const r=vm.runInThisContext('simulationRoom'),[host,guest]=r.members;
const {services,streetsAI,departments,places,businesses,districts,campaign,response}=r;
function command(p,cmd){
 r.receive(p,{a:[cmd],k:[],v:1,p:.36,snap:p.snap,fire:false});
 r.step()
}
assert.equal(new Set(services.staff).size,1100);
assert.deepEqual(departments.map(b=>b.staff.length),[300,300,200]);
assert.deepEqual(districts.map(d=>d.office.staff.length),[120,60,60,60,200]);
assert.equal(services.staff.filter(o=>o.crew===9).length,500);
assert.equal(services.staff.filter(o=>o.ride).length,services.cars.length*2);
assert.equal(services.staff.filter(o=>r.blocked(o.x,o.z,.36)).length,0);
assert.equal(places.length,225);
for(const [x,z] of places.slice(18))assert(!r.blocked(x,z,1.3),'Blocked arrival '+[x,z]);
for(const [i,v] of services.cars.entries()){
 const hit=v.route.find(p=>r.blocked(p.x,p.z,1.07));
 assert(!hit,'Patrol '+i+' intersects obstacle at '+JSON.stringify(hit))
}
assert.equal(businesses.length,200);
assert.deepEqual(districts.map(d=>businesses.filter(b=>b.d===d).length),[40,30,30,30,70]);
assert.equal(businesses.filter(b=>b.type===8).length,20);
console.log('Roster, roads and properties passed');
const team=campaign.team,properties=()=>r.sectors.map(s=>s.owner).join('');
const before=properties();
command(guest,'pact/2');assert(!r.friendly(team,0));
command(host,'pact/1');assert(r.friendly(team,0)&&r.friendly(0,team));
command(host,'shop/0');assert(!campaign.war);
command(host,'pact/2');
assert(r.streetPriority({crew:team},{target:{crew:0}},20)<0);
command(host,'pact/0');assert(!r.friendly(team,0));
for(const d of districts){
 const b=businesses.find(b=>b.d===d&&b.owner!==team);
 command(host,'shop/'+b.num);
 const w=campaign.war;
 assert.equal(w.sector.business,b);
 assert.deepEqual([0,1].map(t=>w.units.filter(o=>o.team===t).length),[10,10]);
 assert.equal(w.units.filter(o=>o.player).length,2);
 for(const t of w.units.filter(o=>o.team))r.pointFor(t,true);
 assert.equal(w.done,0);r.step();assert.equal(b.owner,team);
 assert.equal(before,properties())
}
command(host,'travel/18');r.step();assert.equal(r.snapshot().length,2);
console.log('Treaties, host permissions and five 10 vs 10 captures passed');
r.sendResponse();assert.equal(response.mode,'ready');
for(let i=0;i<36;i++){
 r.streetStep(.5,-10075,-3262);
 for(let j=0;j<10;j++)r.trafficStep(.05)
}
assert(services.shots>0);assert.equal(response.mode,'out');
for(let i=0;i<3000;i++){
 streetsAI.clock+=.25;r.serviceDrive(response,.25);
 if(response.mode==='scene')assert(response.x>-2650&&response.unloaded);
 if(response.mode==='ready')break
}
assert.equal(services.arrivals,1);assert.equal(response.mode,'ready');
r.economyTick();
const b=businesses.find(b=>b.owner===team),income=r.revenue(b),funds=r.treasury[team];
assert(funds>=5000&&r.upgradeBusiness(b));assert.equal(r.revenue(b),income*1.5);
assert(!r.upgradeBusiness(b));assert.equal(r.treasury[team],funds-5000);
const data=JSON.parse(JSON.stringify(r.policyData()));
b.upgraded=false;b.owner=6;r.treasury.fill(0);r.applyPolicy(data);
assert.equal(b.owner,team);assert.equal(r.revenue(b),income*1.5);assert.equal(r.treasury[team],funds-5000);
console.log('Patrol combat, dispatch, return, income, investment and save round trip passed');
