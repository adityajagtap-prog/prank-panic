// Prank Panic - authoritative multiplayer server (Node + ws). Serves the client too.
const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const W=800,H=480,R=14,DT=.05,rooms={};
const ARENAS=[[],[[360,190,80,100]],[[150,100,60,60],[590,100,60,60],[150,320,60,60],[590,320,60,60],[370,210,60,60]]];
const MANIFEST={name:'Prank Panic',short_name:'PrankPanic',start_url:'/',display:'fullscreen',orientation:'landscape',background_color:'#2B1B3D',theme_color:'#2B1B3D',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]};
const ICON='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#2B1B3D"/><text x="50" y="68" font-size="58" text-anchor="middle">🍌</text></svg>';
const srv=http.createServer((q,r)=>{
  if(q.url==='/health')return r.end('ok');
  if(q.url==='/manifest.json'){r.setHeader('content-type','application/json');return r.end(JSON.stringify(MANIFEST))}
  if(q.url==='/icon.svg'){r.setHeader('content-type','image/svg+xml');return r.end(ICON)}
  r.setHeader('content-type','text/html;charset=utf-8');r.end(fs.readFileSync(path.join(__dirname,'index.html')));
});
const wss=new WebSocketServer({server:srv});
const rnd=(a,b)=>a+Math.random()*(b-a);
const mkcode=()=>{let c;do c=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');while(rooms[c]);return c};
const send=(p,o)=>{if(p.ws&&p.ws.readyState===1)p.ws.send(JSON.stringify(o))};
const err=(ws,m)=>ws.send(JSON.stringify({t:'err',m}));
function newP(rm,ws,d){const id=rm.nid++;const p={id,tok:Math.random().toString(36).slice(2),ws,conn:1,dc:0,n:String(d.name||'Player').slice(0,10),h:d.hat|0,x:400,y:240,ix:0,iy:0,fx:1,fy:0,sx:1,sy:0,score:0,stun:0,slip:0,lt:0,lx:0,ly:0,rv:0,ammo:2};rm.ps[id]=p;return p}
function placeTrap(rm,p,k){if(rm.ph!=='play'||p.stun>0||p.ammo<1||rm.traps.filter(t=>t.o===p.id).length>=5)return;p.ammo-=1;const big=!!p.rv;p.rv=0;rm.traps.push({id:rm.tid++,o:p.id,k:Math.max(0,Math.min(2,k)),x:p.x,y:p.y,r:big?36:20,big,arm:.8})}
function bot(rm,p){
  if(rm.ph!=='play'||p.stun>0){p.ix=p.iy=0;return}
  if(!p.tg||Date.now()>p.tt||(p.tg.id&&!rm.coins.some(c=>c.id===p.tg.id))){let best=null,bd=1e9;for(const c of rm.coins){const d=Math.hypot(c.x-p.x,c.y-p.y)-(c.g?60:0)+rnd(0,60);if(d<bd){bd=d;best=c}}p.tg=best||{x:rnd(40,760),y:rnd(40,440)};p.tt=Date.now()+1500}
  const dx=p.tg.x-p.x,dy=p.tg.y-p.y,l=Math.hypot(dx,dy)||1;p.ix=dx/l;p.iy=dy/l;if(l<8)p.tg=null;
  const near=Object.values(rm.ps).some(q=>q!==p&&Math.hypot(q.x-p.x,q.y-p.y)<220);
  if(p.ammo>=1&&((near&&Math.random()<(p.rv?.12:.04))||(p.ammo>=3&&Math.random()<.03)))placeTrap(rm,p,Math.random()*3|0);
}
function startRound(rm){
  rm.round++;rm.ph='play';rm.t=45;rm.coins=[];rm.traps=[];rm.cs=0;rm.ar=ARENAS[(rm.round-1)%3];
  const ps=Object.values(rm.ps);ps.forEach((p,i)=>{const a=i/ps.length*6.283;p.x=400+Math.cos(a)*260;p.y=240+Math.sin(a)*150;p.stun=p.slip=p.lt=0;p.ammo=2;p.rv=0;p.ix=p.iy=0});
}
function wall(p,ar){
  p.x=Math.max(R,Math.min(W-R,p.x));p.y=Math.max(R,Math.min(H-R,p.y));
  for(const[rx,ry,rw,rh]of ar){const cx=Math.max(rx,Math.min(p.x,rx+rw)),cy=Math.max(ry,Math.min(p.y,ry+rh));const dx=p.x-cx,dy=p.y-cy,d=Math.hypot(dx,dy);
    if(d<R){if(d>.01){p.x=cx+dx/d*R;p.y=cy+dy/d*R}else p.y=ry-R}}
}
function tick(rm){
  const ps=Object.values(rm.ps);
  for(const p of ps)if(!p.conn&&Date.now()-p.dc>60000){delete rm.ps[p.id];if(rm.host===p.id){const n=Object.values(rm.ps)[0];if(n)rm.host=n.id}}
  if(!Object.values(rm.ps).some(p=>!p.ai)){delete rooms[rm.code];return}
  if(rm.ph==='play'){
    rm.t-=DT;
    if(rm.t<=0){rm.ph=rm.round>=3?'over':'between';rm.t=7;rm.traps=[];rm.coins=[]}
    rm.cs-=DT;if(rm.cs<=0&&rm.coins.length<9){rm.cs=.8;rm.coins.push({id:rm.tid++,x:rnd(30,770),y:rnd(30,450),g:Math.random()<.12})}
  }else if(rm.ph==='between'){rm.t-=DT;if(rm.t<=0)startRound(rm)}
  for(const p of Object.values(rm.ps)){
    if(p.ai)bot(rm,p);p.stun=Math.max(0,p.stun-DT);p.slip=Math.max(0,p.slip-DT);p.ammo=Math.min(3,p.ammo+DT/4);
    let dx=p.ix,dy=p.iy,sp=p.sp||170;
    if(!p.conn||rm.ph==='lobby'&&false){dx=dy=0}
    if(dx||dy){const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}p.fx=dx;p.fy=dy}
    if(p.stun>0)dx=dy=0;else if(p.slip>0){dx=p.sx;dy=p.sy;sp=300}
    p.x+=dx*sp*DT;p.y+=dy*sp*DT;
    if(p.lt>0){p.x+=p.lx*DT;p.y+=p.ly*DT;p.lt-=DT}
    wall(p,rm.ar);
    if(rm.ph!=='play')continue;
    rm.coins=rm.coins.filter(c=>{if(p.stun<=0&&Math.hypot(c.x-p.x,c.y-p.y)<R+10){p.score+=c.g?3:1;return false}return true});
    rm.traps=rm.traps.filter(t=>{
      t.arm-=DT;
      if(t.arm>0||t.o===p.id||p.stun>0||Math.hypot(t.x-p.x,t.y-p.y)>R+t.r)return true;
      const o=rm.ps[t.o];p.rv=1;let m;
      if(t.k===0){p.slip=1.3;p.sx=p.fx||1;p.sy=p.fy;p.score=Math.max(0,p.score-1);m='🍌 SLIP!'}
      else if(t.k===1){const a=rnd(0,6.283);p.lx=Math.cos(a)*520;p.ly=Math.sin(a)*520;p.lt=.55;p.stun=.5;m='🌀 BOING!'}
      else{p.stun=1.6;p.score=Math.max(0,p.score-2);m='💥 BOOM!'}
      if(t.big){p.stun+=.8;m='🔥 '+m}
      if(o){o.score+=1;o.ammo=Math.min(3,o.ammo+1)}
      rm.ev.push({m,x:t.x|0,y:t.y|0,s:p.id});return false;
    });
  }
  const pl=Object.values(rm.ps).map(p=>({i:p.id,n:p.n,h:p.h,x:p.x|0,y:p.y|0,s:p.score,st:p.stun>0?1:0,sl:p.slip>0?1:0,rv:p.rv,c:p.conn}));
  for(const p of Object.values(rm.ps)){
    send(p,{t:'s',ph:rm.ph,tm:Math.ceil(rm.t),rd:rm.round,ar:rm.ar,host:rm.host,p:pl,me:p.id,am:+p.ammo.toFixed(1),
      co:rm.coins.map(c=>[c.id,c.x|0,c.y|0,c.g?1:0]).concat(rm.traps.filter(t=>t.k===2&&t.o!==p.id).map(t=>[t.id,t.x|0,t.y|0,0])),
      tr:rm.traps.filter(t=>t.arm>0&&(t.k!==2||t.o===p.id)).map(t=>[t.id,t.k,t.x|0,t.y|0,t.r,t.o===p.id?1:0,t.big?1:0]),ev:rm.ev});
  }
  rm.ev=[];
}
wss.on('connection',ws=>{
  let rm,p;
  ws.on('message',raw=>{
    let d;try{d=JSON.parse(raw)}catch{return}
    if(d.t==='create'){const c=mkcode();rm=rooms[c]={code:c,ph:'lobby',round:0,t:0,ps:{},coins:[],traps:[],nid:1,tid:1,host:0,ev:[],ar:[],cs:0};p=newP(rm,ws,d);rm.host=p.id;send(p,{t:'room',code:c,id:p.id,tok:p.tok})}
    else if(d.t==='solo'){const c=mkcode();rm=rooms[c]={code:c,ph:'lobby',round:0,t:0,ps:{},coins:[],traps:[],nid:1,tid:1,host:0,ev:[],ar:[],cs:0,solo:1};p=newP(rm,ws,d);rm.host=p.id;send(p,{t:'room',code:c,id:p.id,tok:p.tok});
      ['Bolt','Zippy'].forEach((n,i)=>{const b=newP(rm,null,{name:'🤖'+n,hat:i+1});b.ai=1;b.tok='';b.sp=135+i*15});startRound(rm)}
    else if(d.t==='join'){
      const r=rooms[String(d.code||'').toUpperCase().trim()];if(!r)return err(ws,'Room not found');if(r.solo)return err(ws,'That room is a solo game');
      const old=Object.values(r.ps).find(q=>d.tok&&q.tok===d.tok);
      if(old){p=old;p.ws=ws;p.conn=1}
      else if(r.ph!=='lobby')return err(ws,'Match already started');
      else if(Object.keys(r.ps).length>=6)return err(ws,'Room is full (6 max)');
      else p=newP(r,ws,d);
      rm=r;send(p,{t:'room',code:r.code,id:p.id,tok:p.tok});
    }
    else if(!p)return;
    else if(d.t==='in'){p.ix=+d.x||0;p.iy=+d.y||0}
    else if(d.t==='start'&&rm.ph==='lobby'&&rm.host===p.id){rm.round=0;Object.values(rm.ps).forEach(q=>q.score=0);startRound(rm)}
    else if(d.t==='rematch'&&rm.ph==='over'){rm.round=0;Object.values(rm.ps).forEach(q=>q.score=0);if(rm.solo)startRound(rm);else rm.ph='lobby'}
    else if(d.t==='leave'){delete rm.ps[p.id];if(rm.host===p.id){const n=Object.values(rm.ps).find(q=>!q.ai);if(n)rm.host=n.id}p=null}
    else if(d.t==='trap')placeTrap(rm,p,d.k|0);
  });
  ws.on('close',()=>{if(p&&p.ws===ws){p.conn=0;p.dc=Date.now();p.ix=p.iy=0}});
});
setInterval(()=>Object.values(rooms).forEach(tick),DT*1000);
srv.listen(process.env.PORT||3000,()=>console.log('Prank Panic on',process.env.PORT||3000));
