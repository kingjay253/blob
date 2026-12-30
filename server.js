const http=require('http'),fs=require('fs'),{WebSocketServer}=require('ws');
const S=6000,R=m=>Math.sqrt(m)*4,rnd=(a,b)=>a+Math.random()*(b-a),hue=()=>rnd(0,360)|0;
const w=(a,b)=>{let d=b-a;if(d>S/2)d-=S;if(d<-S/2)d+=S;return d};
const dist=(a,b)=>Math.hypot(w(a.x,b.x),w(a.y,b.y));
let cells=[],nid=1;const pel=[],bonus=[];
for(let i=0;i<2000;i++)pel.push({x:rnd(0,S),y:rnd(0,S),h:hue()});
for(let i=0;i<16;i++)bonus.push({x:rnd(0,S),y:rnd(0,S)});
const spawn=(n,ws)=>{const p={id:nid++,x:rnd(0,S),y:rnd(0,S),m:20,h:hue(),n,dx:0,dy:0,tx:0,ty:0,ws};cells.push(p);return p};
for(let i=1;i<=6;i++)spawn('Bot '+i,null);

const srv=http.createServer((q,r)=>{
  fs.readFile(__dirname+'/index.html',(e,d)=>{r.writeHead(200,{'Content-Type':'text/html'});r.end(d)});
});
const wss=new WebSocketServer({server:srv});
wss.on('connection',ws=>{
  ws.on('message',d=>{
    let m;try{m=JSON.parse(d)}catch{return}
    if(m.j&&!ws.p)ws.p=spawn(String(m.j).slice(0,12)||'Player',ws);
    if(m.v&&ws.p){ws.p.dx=+m.v[0]||0;ws.p.dy=+m.v[1]||0}
  });
  ws.on('close',()=>{if(ws.p)ws.p.gone=1});
});

function tick(){
  for(const a of cells){
    if(!a.ws){
      let near=1e9,prey=null,threat=null;
      for(const b of cells){
        if(b===a)continue;
        const d=dist(a,b);
        if(b.m>a.m*1.15&&d<R(b.m)+250)threat=b;
        else if(a.m>b.m*1.15&&d<near&&d<400){near=d;prey=b}
      }
      if(threat){a.dx=-w(a.x,threat.x);a.dy=-w(a.y,threat.y)}
      else if(prey){a.dx=w(a.x,prey.x);a.dy=w(a.y,prey.y)}
      else{
        if(Math.hypot(w(a.x,a.tx),w(a.y,a.ty))<30){a.tx=rnd(0,S);a.ty=rnd(0,S)}
        a.dx=w(a.x,a.tx);a.dy=w(a.y,a.ty);
      }
    }
    const l=Math.hypot(a.dx,a.dy)||1;
    const sp=(Math.min(l/40,1)*(150/(R(a.m)+25))+0.8)*3;
    a.x=(a.x+a.dx/l*sp+S)%S;
    a.y=(a.y+a.dy/l*sp+S)%S;
    if(a.m>20)a.m*=0.9985;
    for(const p of pel)if(dist(a,p)<R(a.m)){a.m+=1;p.x=rnd(0,S);p.y=rnd(0,S)}
    for(const b of bonus)if(dist(a,b)<R(a.m)+14){a.m+=15;b.x=rnd(0,S);b.y=rnd(0,S)}
  }
  for(const a of cells)for(const b of cells){
    if(a===b||a.gone||b.gone||a.m<=b.m*1.15)continue;
    if(dist(a,b)<R(a.m)){
      a.m+=b.m;
      if(b.ws)b.gone=1;else{b.m=20;b.x=rnd(0,S);b.y=rnd(0,S)}
    }
  }
  for(const c of cells)if(c.gone&&c.ws){
    if(c.ws.readyState===1)c.ws.send(JSON.stringify({dead:1}));
    c.ws.p=null;
  }
  cells=cells.filter(c=>!c.gone);
  const P=cells.map(c=>[c.id,Math.round(c.x),Math.round(c.y),Math.round(c.m),c.h,c.n]);
  const B=bonus.map(b=>[Math.round(b.x),Math.round(b.y)]);
  for(const me of cells){
    if(!me.ws||me.ws.readyState!==1)continue;
    const F=[];
    for(const q of pel)
      if(Math.abs(w(me.x,q.x))<1700&&Math.abs(w(me.y,q.y))<1700)F.push([Math.round(q.x),Math.round(q.y),q.h]);
    me.ws.send(JSON.stringify({me:me.id,p:P,b:B,f:F}));
  }
}
setInterval(tick,50);
srv.listen(process.env.PORT||3000);
