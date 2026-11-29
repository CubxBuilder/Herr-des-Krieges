const http=require("http");
const fs=require("fs");
const path=require("path");
const{WebSocketServer}=require("ws");
const PORT=process.env.PORT||10000;
const CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TYPES={".html":"text/html; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",".svg":"image/svg+xml"};
const ASSETS=path.join(__dirname,"assets");
const INDEX=path.join(__dirname,"index.html");
const rooms=new Map();
const server=http.createServer((req,res)=>{
let p;
try{p=decodeURIComponent(req.url.split("?")[0])}catch(e){res.writeHead(400);res.end("400");return}
if(p==="/")p="/index.html";
const file=path.join(__dirname,p);
if(file!==INDEX&&!file.startsWith(ASSETS+path.sep)){res.writeHead(404);res.end("404");return}
fs.readFile(file,(err,data)=>{
if(err){res.writeHead(404);res.end("404");return}
res.writeHead(200,{"Content-Type":TYPES[path.extname(file).toLowerCase()]||"application/octet-stream"});
res.end(data);
});
});
const wss=new WebSocketServer({server});
function newCode(){
let c;
do{
c="";
for(let i=0;i<5;i++)c+=CHARS[Math.floor(Math.random()*CHARS.length)];
}while(rooms.has(c));
return c;
}
function send(ws,o){
if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));
}
function leave(ws){
const room=rooms.get(ws.room);
if(!room)return;
rooms.delete(ws.room);
room.players.forEach(p=>{
if(p!==ws){
send(p,{t:"left"});
p.room=null;
}
});
ws.room=null;
}
wss.on("connection",ws=>{
ws.alive=true;
ws.room=null;
ws.on("pong",()=>ws.alive=true);
ws.on("message",raw=>{
let m;
try{m=JSON.parse(raw)}catch(e){return}
if(m.t==="create"){
if(ws.room)leave(ws);
const code=newCode();
rooms.set(code,{players:[ws]});
ws.room=code;
send(ws,{t:"created",code});
}else if(m.t==="join"){
if(ws.room)leave(ws);
const code=String(m.code||"").toUpperCase();
const room=rooms.get(code);
if(!room){send(ws,{t:"error",msg:"Dieser Code existiert nicht."});return}
if(room.players.length>=2){send(ws,{t:"error",msg:"Das Spiel ist bereits voll."});return}
room.players.push(ws);
ws.room=code;
send(room.players[0],{t:"start",you:1});
send(room.players[1],{t:"start",you:2});
}else if(m.t==="act"){
const room=rooms.get(ws.room);
if(!room||room.players.length<2)return;
room.players.forEach(p=>{if(p!==ws)send(p,{t:"act",a:m.a})});
}
});
ws.on("close",()=>leave(ws));
});
setInterval(()=>{
wss.clients.forEach(ws=>{
if(!ws.alive){ws.terminate();return}
ws.alive=false;
ws.ping();
});
},25000);
server.listen(PORT,()=>console.log("Herr des Krieges läuft auf Port "+PORT));
