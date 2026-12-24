// 手元で対戦・記録・ランキングを試すための小さなサーバー(本番の server.js とは別。DB はメモリの中)
//   node src/kamikiri/test/vsdev.js → http://127.0.0.1:4391/kamikiri/   速く回す時は FAST=1 T='{"countMs":1500}'
const path=require('path'),http=require('http'),{ROOT,SRV,mod}=require('./env');const express=mod('express'),{Server}=mod('socket.io');
const app=express();app.use(express.json());if(process.env.WEB_DIR)app.use('/kamikiri',express.static(process.env.WEB_DIR));app.use(express.static(path.join(ROOT,'public')));const h=http.createServer(app),io=new Server(h);
const D=mod('better-sqlite3'),db=new D(':memory:');
const own={on:false};app.post('/test/owner',(q,r)=>{own.on=!!q.body.on;r.json({ok:true})});app.get('/test/rows',(q,r)=>r.json(db.prepare('SELECT * FROM kamikiri_rank').all()));
const rank=require(SRV+'/kamikiri-rank.js').mountKamikiriRank(app,{db,owner:()=>own.on,...(process.env.FAST?{limits:{slackMs:1e12}}:{})});
const times=process.env.T?JSON.parse(process.env.T):{};require(process.env.ROOM||SRV+'/kamikiri-room.js').mountKamikiri(app,io,{times,onTeam:r=>rank.team(r.kind,r)});
require(path.join(ROOT,'kamikiri-save.js')).mountKamikiriSave(app,{db,secure:false});
h.listen(+process.env.PORT||4391,'127.0.0.1',()=>console.log('ready'));
