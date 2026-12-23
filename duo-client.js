'use strict';
// Shared by the LAN server and the browser room. Rendering stays local.
// Controls are sent as intents. All moving entities come from a single room.
const roomTitle=window.duoSocket?'Игра вдвоём':'Игра по Wi-Fi';
document.title='Чердаклы · '+roomTitle;
const net={self:null,state:null,cars:new Map(),people:new Map(),mates:new Map(),queue:[],lost:false,frame:0,ruins:new Set()};
fleet.length=0;
const lanStyle=document.createElement('style');
lanStyle.textContent=`
#lanStatus{position:absolute;left:50%;transform:translateX(-50%);top:4.3vh;padding:9px 15px;border-radius:12px;background:#201c31f2;font-size:14px;white-space:nowrap;color:#fff4d8}
#lanStatus b{color:#7aebc5}#lanStatus span{color:#ffcf74}
#lanLink{user-select:text;display:block;padding:12px 0;color:#83ebc7;font:bold 17px Consolas,monospace}
#lanInfo{margin:0 0 16px;line-height:1.55}
.lanName{position:absolute;transform:translate(-50%,-100%);background:#201c31ee;border-bottom:3px solid #78f3cd;border-radius:7px;padding:4px 8px;font-size:12px;white-space:nowrap}
#hud:has(#lanStatus) #toast{max-width:90vw;white-space:normal;text-align:center}
@media(min-width:981px) and (max-width:1260px){#lanStatus{left:37%;padding:8px 10px;font-size:12px}}
@media(max-width:980px){#lanStatus{top:68px;font-size:12px;padding:6px 10px}#hud:has(#lanStatus) #toast{top:27%}}
@media(max-width:680px){#brand{top:12px;left:2.5vw;font-size:23px}#tools{top:11px}#lanStatus{top:51px;left:2.5vw;transform:none;font-size:11px;padding:5px 8px}#hud:has(#lanStatus) #warBar,#hud:has(#lanStatus) #raidNotice{top:86px}#lanLink{font-size:14px}}
`;
document.head.append(lanStyle);
const statusBox=document.createElement('div');statusBox.id='lanStatus';$('hud').append(statusBox);
$('help').insertAdjacentHTML('afterbegin','<section id="lanInfo">Открой эту ссылку на втором компьютере в той же сети<code id="lanLink"></code>Первый игрок выбирает группировку и запускает капт для всех. В меню игра продолжается.</section><div>К товарищу пешком <kbd>Y</kbd></div>');
if(window.duoSocket){
 $('lanInfo').textContent='Ведущий выбирает группировку и запускает капт. Меню не ставит игру на паузу. При выходе одного игрока комната закрывается.';
 const leave=document.createElement('button');leave.textContent='Выйти из комнаты';
 leave.onclick=()=>{if(confirm('Завершить игру вдвоём?'))window.duoSocket.exit()};
 $('lanInfo').append(document.createElement('br'),leave)
}else $('lanLink').textContent=window.lanInvite;
for(const el of $('help').querySelectorAll('div'))if(el.textContent.includes('Отпустить отряд'))el.remove();
$('boot').textContent='Подключение…';
$('where').textContent=window.duoSocket?'ИГРА ВДВОЁМ':'ДОМАШНЯЯ СЕТЬ';
$('legend').textContent='Мятные номера — товарищи · Жёлтая стрелка — ты · Колесо — масштаб';
const socket=window.duoSocket||new WebSocket('ws://'+location.host+location.pathname+'/play');
const rawPanel=panel,rawInput=input,rawAreas=showAreas,ordinarySeats=seatDriver;
const hostPlayer=()=>net.state?.players[0]?.id===net.self?.id;
function queue(c){if(net.self&&net.queue.length<16)net.queue.push(c)}
function transmit(){
 if(socket.readyState!==1||!net.self||socket.bufferedAmount>4096)return;
 socket.send(JSON.stringify({k:menu?[]:[...key],a:net.queue.splice(0),v:view,p:pitch,snap:net.self.snap,near:nearCam,
  fire:!menu&&combat.held,aim:!menu&&combat.alt,aspect:camera.aspect}))
}
const sending=setInterval(transmit,32);
saveMenu.network(hostPlayer,data=>socket.send(JSON.stringify(data)));
let stopping=false;
if(!window.duoSocket&&location.hostname==='127.0.0.1'){
 const finish=document.createElement('button');finish.textContent='Остановить сервер';
 finish.onclick=()=>{
  if(socket.readyState===1&&confirm('Завершить игру для всех? Состояние комнаты будет удалено.')){
   stopping=true;socket.send('stop')
  }
 };
 $('help').append(finish)
}
socket.onclose=e=>{
 clearInterval(sending);net.lost=true;stopButtons();key.clear();if(mouseHeld())document.exitPointerLock();
 $('boot').hidden=false;$('boot').style.cssText='font:600 19px Segoe UI;text-align:center;padding:24px;z-index:100';
 $('boot').textContent=stopping||e.code===4000?'Сервер остановлен. Можно закрыть вкладку.':e.code===4004?'Все 4 места заняты. Когда место освободится, обнови страницу.':'Связь потеряна. Проверь окно сервера и обнови страницу по актуальной ссылке.';
 if(gain)gain.gain.value=0;
 if(window.duoSocket){$('boot').hidden=true;$('hud').hidden=true;$('overlay').hidden=true}
};
function leaderAction(c){
 if(hostPlayer()){queue(c);panel('');transmit()}
 else{panel('');toast('Команду и капт выбирает ведущий')}
}
panel=mode=>{
 rawPanel(mode);
 if(menu==='help')$('title').textContent=roomTitle;

 if(menu)transmit()
};
input=c=>{
 if(!net.self)return;
 if(['KeyM','KeyT','KeyG','Escape','KeyC'].includes(c)||menu)return rawInput(c);
 if(combat.respawn)return;
 enableAudio();key.add(c);
 if(c==='KeyB'){leaderAction(c);return}
 if(c==='KeyE'||c==='KeyV'){toast('Вместо личного отряда с тобой играют друзья · N вызвать резерв');return}
 if(/^Digit[0-9]$/.test(c)||['KeyL','KeyZ','KeyQ','KeyR','KeyJ','KeyK','KeyF','Space','KeyN','KeyY','KeyH','Home'].includes(c))queue(c);
 transmit()
};
attack=alt=>{queue(alt?'KeyK':'KeyJ');transmit()};
equip=i=>{const k=(i+gear.length)%gear.length;queue(k===10?'KeyZ':'Digit'+((k+1)%10));transmit()};
resetGame=()=>queue('Home');
travel=i=>{queue('travel/'+i);panel('')};
takeModel=()=>{queue(picked===aircraftId?'garageAir':'car/'+picked);panel('');transmit()};
$('take').onclick=takeModel;
visitBase=()=>{queue('base');panel('')};
beginWar=s=>leaderAction(s.post?'post/'+s.post.site:s.business?'shop/'+s.business.num:'war/'+s.id);
treatyAction=(team,state)=>leaderAction('pact/'+(team*3+state));
investAction=num=>leaderAction('invest/'+num);
joinRaid=()=>leaderAction('KeyB');
$('raidNotice').onclick=joinRaid;
endWar=()=>leaderAction('retreat');
chooseCrew=id=>{
 if(id===campaign.team)queue('skin/'+campaign.skin);
 else if(hostPlayer())queue('crew/'+id);
 showAreas();transmit()
};
showAreas=()=>{
 rawAreas();
 const host=hostPlayer();
 for(const b of document.querySelectorAll('[data-crew],#startWar,#retreat'))if(!host)b.disabled=true;
 if($('startWar'))$('startWar').textContent=host?'В бой всей командой':'Капт запускает ведущий';
 if($('retreat'))$('retreat').textContent=host?'Вывести всю команду':'Команду выводит ведущий';
 const info=document.querySelector('#areas .side > .desc');
 if(info)info.textContent=(campaign.last?campaign.last+' · ':'')+'Ведущий — игрок '+net.state.players[0].id+'. В бою каждый заменяет одного бота.'
};
for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>travel(+b.dataset.place);
addEventListener('blur',()=>{stopButtons();key.clear();transmit()});
function drawPartners(pt,full,caption,circ){
 if(!net.state)return;
 const used=new Set();
 for(const p of net.state.players){
  if(p.id===net.self.id||p.seat>=0&&drive&&p.car===net.self.car)continue;
  if(p.seat>=0&&used.has(p.car))continue;
  if(p.seat>=0)used.add(p.car);
  let [x,z]=pt(p.x,p.z);
  if(!full){const f=max(1,hypot(x-210,z-210)/162);x=210+(x-210)/f;z=210+(z-210)/f}
  circ(x,z,full?23:16,'#1b2435');circ(x,z,full?19:13,'#70ebbf');caption(String(p.id),x,z,full?24:17)
 }
}
function target(o,x,z,a){
 if(o.x==null||hypot(o.x-x,o.z-z)>4){o.x=x;o.z=z;o.angle=a}
 Object.assign(o,{tx:x,tz:z,ta:a})
}
function advance(o,f){
 o.x=mix(o.x,o.tx,f);o.z=mix(o.z,o.tz,f);o.angle=turn(o.angle,o.ta,f)
}
function updateCars(s){
 const seen=new Set();support.cars=[];
 for(const [id,model,x,z,a,speed,steer,spin,braking,route,crew,order,hp,fuse,exploded,flat,driverHP,passengerHP,glass,lift,roll,nod,kick,roadSpeed,service,unloaded,mode] of s.cars){
  let v=net.cars.get(id);
  if(!v){v=createVehicle((models[model]||serviceModels[model-100]),{});net.cars.set(id,v)}
  seen.add(id);
  if(v.model.id!==model||v.damage&&(hp>v.damage.hp+1||v.damage.exploded&&!exploded))paintCar(v,(models[model]||serviceModels[model-100]));
  target(v,x,z,a);
  Object.assign(v,{yaw:v.angle,speed,steer,spin,braking,route:!!route,patrol:crew>=0,crew,backup:order>=0,order,driverHP,passengerHP,glass,lift,roll,nod,roadSpeed,service,unloaded,mode});
  v.riders=s.players.filter(p=>p.seat>=0&&p.car===id);
  if(v.backup){v.team=[];support.cars.push(v)}
  if(hp<100||flat||glass||lift||nod||roll||v.damage){
   const d=integrity(v);
   if(exploded&&!d.exploded){d.ash=10;if(hypot(v.x-px,v.z-pz)<100)effect('boom')}
   if(kick>d.kick+.01&&id===net.self.car&&net.self.seat>=0)shake.amount=max(shake.amount,kick*2);
   Object.assign(d,{hp,fuse,exploded,flat,kick:kick||0})
  }
 }
 if(support.cars.length)support.cars[0].team=Array(s.reserve[2]).fill({dead:false});
 for(const [id,v] of net.cars)if(!seen.has(id)){repair(v);net.cars.delete(id);fleet.splice(fleet.indexOf(v),1)}
}
seatDriver=v=>{
 ordinarySeats(v);
 if(v.route)return;
 const driver=v.visual.getObjectByName('driver'),parent=driver.parent;
 const names=['driver','passenger','rearLeft','rearRight'];
 for(let i=0;i<4;i++){
  const present=v.riders.some(p=>p.seat===i);
  let m=parent.getObjectByName(names[i]);
  if(!m&&present){
   m=driver.clone();m.name=names[i];m.scale.x=i===2?1:-1;m.position.z=.68;m.position.y=-.045;parent.add(m)
  }
  if(m)m.visible=present
 }
};
function updatePeople(s){
 const seen=new Set();streetsAI.active=[];
 for(const [id,kind,crew,style,age,x,z,angle,phase,dead,hurt,walk,backup,chief,gun,height,aimTilt,firing] of s.people){
  seen.add(id);let o=net.people.get(id);
  if(!o){
   o={kind,crew:crew<0?undefined:crew,style,age,street:kind===1};
   if(kind)o.actor=recruit(factions[crew],style,!!chief);else bindActor(o);
   net.people.set(id,o)
  }
  o.walk=walk||o.phase!==phase;
  Object.assign(o,{phase,dead,hurt,backup,gun,height,aimTilt,firing,team:crew===s.team?0:1});target(o,x,z,angle);
  if(o.street)streetsAI.active.push(o);
  if(kind===2&&campaign.war)campaign.war.units.push(o)
 }
 for(const [id,o] of net.people)if(!seen.has(id)){
  if(o.kind)releaseFighter(o);else releaseActor(o);
  net.people.delete(id)
 }
}
function releaseMate(o){
 if(o.aircraft){o.aircraft.root.removeFromParent();o.aircraft=null}
 if(o.weapon){o.weapon.removeFromParent();o.weapon=null}
 releaseFighter(o)
}
function updateMates(s){
 const seen=new Set();
 for(const p of s.players)if(p.id!==s.id){
  seen.add(p.id);
  let o=net.mates.get(p.id);
  if(!o){
   const label=document.createElement('div');label.className='lanName';$('hud').append(label);
   o={label};net.mates.set(p.id,o)
  }
  if(o.actor&&(o.actor.crew!==s.team||o.actor.skin!==p.skin))releaseMate(o);
  if(!o.actor)o.actor=recruit(crews[s.team],p.skin);
  o.data=p;target(o,p.x,p.z,p.angle);
  o.label.textContent='Игрок '+p.id+' · '+Math.ceil(p.hp)+' ♥'
 }
 for(const [id,o] of net.mates)if(!seen.has(id)){releaseMate(o);o.label.remove();net.mates.delete(id)}
}
const lanStructures=[...new Set([...grid.values()].flat().filter(b=>b.kind))];
function fromMatch(m){return m?{...m,sector:m.post!=null?siteArena(outposts[m.post],true):m.shop==null?sectors[m.sector]:businessArena(businesses[m.shop]),units:[]}:null}
socket.onmessage=e=>{
 const s=JSON.parse(e.data),p=s.players.find(o=>o.id===s.id),old=net.self,prev=net.state;
 const change=!old||old.snap!==p.snap;
 const battle=prev?.war?.round!==s.war?.round;
 const outfitChanged=!old||prev.team!==s.team||old.skin!==p.skin;
 net.state=s;net.self=p;
 if(s.archive)saveMenu.reply(s.archive);
 if(prev&&prev.epoch!==s.epoch){worldFiles.restoreScenery([],s.pits||[]);net.queue.length=0;net.ruins.clear()}
 applyPolicy(s);streetsAI.clock=s.now;[support.ready,support.until]=s.reserve;
 Object.assign(campaign,{joined:true,team:s.team,skin:p.skin,war:fromMatch(s.war),raid:fromMatch(s.raid),last:s.last});
 if(campaign.war){
  campaign.war.mine=s.mine;campaign.selected=s.war.sector;
  if(s.war.post==null&&s.war.shop==null&&s.raid?.sector===s.war.sector)campaign.raid=campaign.war
 }
 else if(!prev||prev.team!==s.team)campaign.selected=crews[s.team].home.id;
 if(prev?.lots!==s.lots)sectors.forEach(o=>o.owner=+s.lots[o.id]);
 if(outfitChanged)dress();
 updateCars(s);updatePeople(s);updateMates(s);
 if(change){
  px=p.x;pz=p.z;view=p.view;pitch=p.pitch;heading=p.angle;
  stopButtons();key.clear();followTime=performance.now()+900;
  if(battle&&menu&&menu!=='saves')panel('')
 }
 current=net.cars.get(p.car);drive=p.seat>=0;hero.root.visible=!drive;
 if(change&&drive){current.x=p.x;current.z=p.z;current.angle=current.ta}
 const newSlot=combat.slot!==p.slot;
 Object.assign(combat,s.status,{air:p.air,hp:p.hp,y:p.y,respawn:p.dead,slot:p.slot});
 for(let i=0;i<s.ammo.length;i++)gear[i+2].rounds=s.ammo[i];
 if(!p.air&&newSlot&&armed()&&pitch>.135)pitch=.065;
 if(change||newSlot||old.seat!==p.seat||!!old.air!==!!p.air){
  for(const a of props)if(a)a.visible=false;
  tips();
  if(p.seat>0)$('tips').innerHTML='<span><kbd>ПКМ</kbd>Прицел</span><span><kbd>ЛКМ</kbd>Огонь</span><span><kbd>F</kbd>Выйти</span>'
 }
 if(s.pits&&(s.pits.length!==craters.length||s.pits.some(([x,z],i)=>x!==craters[i].x||z!==craters[i].z)))updateCraters(s.pits);
 const missing=new Set();
 for(const [id,x,y,z,a,b,c] of s.ruins){
  missing.add(id);
  if(!net.ruins.has(id))breakStructure(lanStructures[id],V(x,y,z),V(a,b,c),Infinity)
 }
 for(const id of net.ruins)if(!missing.has(id))restoreStructure(lanStructures[id]);
 net.ruins=missing;
 if(!menu){
  for(const xyz of s.blasts||[])blastVisual(V(...xyz));
  for(const [x,y,z,a,b,c] of s.trails||[])grenadeTrail(V(x,y,z),V(a,b,c));
  for(const sound of s.sounds)effect(sound);
  let volley=false;
  for(const [x,y,z,a,b,c,impact,shooter] of s.lines)if(hypot(x-p.x,z-p.z)<120){
   tracer(V(x,y,z),V(a,b,c),impact);
   if(shooter!==s.id)volley=true;
   else{glint.intensity=2.3;glint.position.set(x,y,z);flash.position.set(x,y,z);flash.scale.set(.097,.097,.21)}
  }
  if(volley)effect('volley')
 }
 if(s.note)toast(s.note,2700);
 if(menu==='areas'&&(outfitChanged||prev?.lots!==s.lots||prev?.raid?.sector!==s.raid?.sector||prev?.players[0].id!==s.players[0].id))showAreas()
};

function renderMates(f){
 for(const o of net.mates.values()){
  advance(o,f);
  const a=o.actor,p=o.data;
  const [mx,mz]=here();
  if(p.air&&!o.aircraft)o.aircraft=helicopter();
  if(o.aircraft)flyModel(o.aircraft,hypot(o.x-mx,o.z-mz)<350&&p.air,o.x,o.z,p.view);
  if(p.air||p.seat>=0||hypot(o.x-mx,o.z-mz)>230){a.root.visible=false;o.label.hidden=true;continue}
  const dead=p.dead?2.66-p.dead:0;
  Object.assign(o,{phase:p.phase,dead,hurt:0});poseFighter(o,p.walk);
  a.marker.visible=a.rifle.visible=false;
  if(o.weapon&&o.slot!==p.slot){o.weapon.removeFromParent();o.weapon=null}
  if(!o.weapon&&p.slot>=2){
   o.slot=p.slot;o.weapon=props[p.slot].clone();
   o.weapon.position.set(.13,1.31,-.39);a.root.add(o.weapon)
  }
  if(o.weapon){o.weapon.visible=!dead;o.weapon.rotation.set(.036-p.pitch,0,0)}
  else a.walk(p.phase,p.walk?.8:0);
  a.root.position.y+=p.y;
  const pos=V(o.x,2.26+p.y,o.z).project(camera);
  o.label.hidden=pos.z>1||pos.z<0||abs(pos.x)>1||abs(pos.y)>1||hypot(o.x-mx,o.z-mz)>85;
  o.label.style.left=(pos.x*.5+.5)*100+'%';o.label.style.top=(.5-pos.y*.5)*100+'%'
 }
}
function roomHud(){
 const s=net.state,p=net.self;
 const role=p.air?'Пилот':p.seat===0?'Водитель':p.seat>0?'Пассажир '+p.seat:hostPlayer()?'Ведущий':'В команде';
 const line='<b>● '+(window.duoSocket?'Вместе　2/2':'Wi-Fi　'+s.players.length+'/4')+'</b>　Игрок '+Number(p.id)+'　<span>'+role+'</span>';
 if(net.line!==line){statusBox.innerHTML=line;net.line=line}
 $('action').hidden=!s.auto;
 if(s.auto)$('action').textContent='F　'+(s.auto[1]?'К товарищу · ':'Сесть · ')+s.auto[0];
 combatHud();supportHUD();raidNotice();boardScore();airHud();
 if(drive){
  const d=current.damage;
  $('vehicleName').textContent=current.model.name+(d?d.hp?' · '+Math.ceil(d.hp)+'%':d.exploded?' · Сгорела':' · Огонь · F':'');
  $('num').textContent=Math.round((current.roadSpeed??abs(speed))*3.6)
 }
 const [x,z]=here();$('street').textContent=(hypot(x,z)<35?'Кольцо':nearest(x,z,true)[1]?.name||'Чердаклы')+(goal?' · ⚑ '+Math.round(hypot(x-goal[0],z-goal[1]))+' м':'');
 if(goal&&hypot(x-goal[0],z-goal[1])<8)goal=null;
 drawMap()
}
function lanFrame(now){
 if(net.lost)return;
 requestAnimationFrame(lanFrame);
 const dt=min(.12,max(.001,(now-net.frame)/1000)),f=1-Math.exp(-dt*29);net.frame=now;
 const p=net.self;
 if(!p)return;
 animateEffects(dt);
 for(const v of fleet){advance(v,f);v.yaw=v.angle}
 ({x:cx,z:cz,speed,yaw,steer}=current);
 px=mix(px,p.x,f);pz=mix(pz,p.z,f);heading=turn(heading,p.angle,f);
 if(menu){if(menu==='map'&&now-lastUI>240){drawMap(true);lastUI=now}return}
 if(drive&&p.seat===0&&!combat.held&&!combat.alt&&combat.aim<.05&&!key.has('KeyJ')&&now>followTime)view=turn(view,yaw,1-Math.exp(-dt*5.7));
 hero.root.position.set(px,.065+combat.y,pz);hero.root.rotation.set(0,-(armed()?view:heading),0);
 hero.shadow.visible=!p.dead;hero.walk(p.phase,p.walk?.94:0);
 if(p.dead)hero.root.rotation.x=min(1,(2.65-p.dead)*1.3)*1.52;
 else if(!drive)poseHero();
 for(const o of net.people.values()){
  advance(o,f);
  if(o.kind)poseFighter(o,o.walk&&!o.dead);
  else{
   const a=o.actor;a.root.visible=true;a.shadow.visible=!o.dead;
   a.root.position.set(o.x,.065+(o.dead?.17:0),o.z);
   a.root.rotation.set(min(1,o.dead/.7)*1.54,-o.angle,0,'YXZ');
   a.walk(o.phase,o.walk&&!o.dead?.75:0)
  }
 }
 const [x,z]=here();drawFleet(x,z);
 for(const v of fleet)if(v.visual){
  if(v.glass)for(const pane of v.glass)crackGlass(v,pane);
  if(v.damage?.fuse>0)v.damage.fuse=max(v.damage.fuse,dt+.01)
 }
 updateCamera(x,z);damageFrame(dt);poseWindowGun();camera.updateMatrixWorld();renderMates(f);motorSound();
 if(now-lastUI>80){roomHud();lastUI=now}
 daylight.value=now*.001;renderer.render(scene,camera);$('boot').hidden=true
}
requestAnimationFrame(lanFrame);
