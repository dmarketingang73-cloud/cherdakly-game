// Run with Node from the project root. Exercise the real LAN simulation without a browser.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
global.self=global;
global.setInterval=()=>{};
const source=fs.readFileSync('room-worker.js','utf8');
const exportsLine='return {members,connect,disconnect,receive,step,snapshot}';
const hooks='raidColumns,breaches,startRaid,finishRaid,scoreControl,simulateMatch,siteArena,outposts,matchSlots,createVehicle,services,streetsAI,departments,serviceDrive,sendResponse,response,blocked,places,policyData,applyPolicy,changePact,treasury,treaties,opponent,streetStep,businesses,districts,businessArena,finishFight,pointFor,campaign,trafficStep,sectors,createMatch,economyTick,revenue,upgradeBusiness,friendly,streetPriority';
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
 assert.deepEqual(w.score,[0,0]);
 w.time=1;
 for(const t of w.units)Object.assign(t,{x:w.sector.x+45*t.team,z:w.sector.z});
 for(let i=0;i<40;i++)r.scoreControl(w,1);
 assert.equal(w.done,0);r.step();assert.equal(b.owner,team);
 assert.equal(before,properties())
}
console.log('First captures OK');
for(const b of businesses){
 const s=r.businessArena(b);
 assert.equal(r.matchSlots(s).length,20);
 assert(s.graph.nodes.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<s.radius*.5),'No access to '+b.num)
}
console.log('200 capture zones reachable');
for(const [i,b] of businesses.entries())for(const other of businesses.slice(0,i))
 assert(Math.hypot(b.x-other.x,b.z-other.z)>130);
for(const num of [2,44,79,136]){
 const b=businesses[num],w=r.createMatch(r.businessArena(b),0,1);
 for(let i=0;i<1100&&w.done===undefined;i++)r.simulateMatch(w,.2);
 console.log(b.name,w.score,Math.round(w.time));
 assert(w.score.some(n=>n>0),'NPCs failed to contest '+b.name)
}
for(const post of r.outposts){
 command(host,'post/'+post.site);
 const w=campaign.war;assert.equal(w.sector.post,post);
 assert.equal(w.teams[1],post.id);
 w.time=1;
 for(const t of w.units)Object.assign(t,{x:w.sector.x+45*t.team,z:w.sector.z});
 for(let i=0;i<40;i++)r.scoreControl(w,1);
 r.step();assert.equal(post.owner,team);
 post.owner=post.id
}
console.log('7 outposts captured');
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

// Exercise manual attacks in both directions. Check post ownership separately.
for(const [id,index] of [[5,0],[2,100]]){
 command(host,'crew/'+id);command(host,'war/'+index);
 assert.equal(campaign.war.sector,r.sectors[index]);
 assert.equal(campaign.war.teams[0],id);
 assert.equal(campaign.war.units.length,40);
 r.finishFight(campaign.war,0);
 assert.equal(r.sectors[index].owner,id)
}
console.log('Manual cross-town attacks passed');
for(const v of r.raidColumns){
 const hit=v.route.find(p=>r.blocked(p.x,p.z,1.05));
 assert(!hit,'Blocked in corridor '+JSON.stringify(hit));
 const initial=v.passes;
 for(let i=0;i<3800&&v.passes===initial;i++){
  streetsAI.clock+=.1;
  const x=v.x,z=v.z;
  r.serviceDrive(v,.1);
  assert(Math.hypot(x-v.x,z-v.z)<6,'Vehicle teleported')
 }
 assert(v.passes>initial,'Column failed to arrive '+v.crew);
 const attack=r.breaches.find(b=>b.attacker===v.crew);
 assert(attack&&!!attack.s.village===v.driveToVillage);
 r.startRaid();
 assert.equal(campaign.raid.attacker,v.crew);
 campaign.raid.done=0;r.finishRaid(campaign.raid)
}
console.log('AI corridor and reciprocal territorial raids passed');
