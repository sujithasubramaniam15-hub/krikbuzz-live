import express from 'express';import http from 'http';import {WebSocketServer} from 'ws';
import {DatabaseSync} from 'node:sqlite';import jwt from 'jsonwebtoken';import bcrypt from 'bcrypt';import crypto from 'crypto';
const E=process.env,SECRET=E.JWT_SECRET||crypto.randomBytes(32).toString('hex');
const db=new DatabaseSync(E.DB_PATH||'krikbuzz.db');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,hash TEXT,role TEXT);
CREATE TABLE IF NOT EXISTS matches(id INTEGER PRIMARY KEY,done INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY AUTOINCREMENT,match_id INT,runs INT,wicket INT,extra INT,over TEXT,text TEXT);
CREATE TABLE IF NOT EXISTS predictions(user_id INT,match_id INT,total INT,points INT,UNIQUE(user_id,match_id));
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY,user_id INT,message TEXT,at INT);`);
const q=(s,...a)=>db.prepare(s).all(...a),one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
if(E.ADMIN_EMAIL&&E.ADMIN_PASSWORD)run('INSERT OR IGNORE INTO users(name,email,hash,role) VALUES(?,?,?,?)','Admin',E.ADMIN_EMAIL.toLowerCase(),bcrypt.hashSync(E.ADMIN_PASSWORD,10),'admin');
const newMatch=()=>run('INSERT INTO matches(done) VALUES(0)');
if(!one('SELECT 1 FROM matches'))newMatch();
export function state(){const m=one('SELECT * FROM matches ORDER BY id DESC');
 const b=q('SELECT * FROM balls WHERE match_id=? ORDER BY seq',m.id);
 const legal=b.filter(x=>!x.extra).length,runs=b.reduce((s,x)=>s+x.runs,0),wickets=b.reduce((s,x)=>s+x.wicket,0);
 return{id:m.id,teams:['Chennai Chargers','Mumbai Mavericks'],batting:'Chennai Chargers',maxOvers:5,runs,wickets,legal,overs:`${Math.floor(legal/6)}.${legal%6}`,done:!!m.done,locked:legal>=6||!!m.done}}
let wss;const cast=o=>wss?.clients.forEach(c=>c.readyState===1&&c.send(JSON.stringify(o)));
async function ai(prompt,fallback){if(!E.ANTHROPIC_API_KEY)return{text:fallback,source:'fallback'};
 try{const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:AbortSignal.timeout(8000),headers:{'content-type':'application/json','x-api-key':E.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:E.AI_MODEL||'claude-haiku-5-5',max_tokens:200,messages:[{role:'user',content:prompt}]})});
 if(!r.ok)throw 0;const t=(await r.json()).content.find(c=>c.type==='text').text;return{text:t,source:'ai'}}catch{return{text:fallback,source:'fallback'}}}
export function bowl(forced){let s=state();if(s.done)return null;
 const o=forced??[0,1,1,1,2,4,4,6,'W','Wd',0,1][Math.random()*12|0];
 const w=+(o==='W'),x=+(o==='Wd'),r=w?0:x?1:o,n=s.legal+(x?0:1);
 const over=`${Math.floor(s.legal/6)}.${s.legal%6+1}`;
 const text=w?'OUT! The batter has to go.':x?'Wide ball, one extra run.':r>=4?`${r} runs! Cleared to the boundary.`:r?`${r} run(s) taken.`:'Dot ball.';
 const seq=Number(run('INSERT INTO balls(match_id,runs,wicket,extra,over,text) VALUES(?,?,?,?,?,?)',s.id,r,w,x,over,text).lastInsertRowid);
 s=state();if(n>=30||s.wickets>=10){run('UPDATE matches SET done=1 WHERE id=?',s.id);
  run('UPDATE predictions SET points=max(0,100-5*abs(total-?)) WHERE match_id=?',s.runs,s.id);s=state()}
 const ball={seq,match_id:s.id,runs:r,wicket:w,extra:x,over,text};cast({type:'ball',ball,state:s});
 if(E.ANTHROPIC_API_KEY)ai(`One short cricket commentary line for ball ${over}: ${text} Score ${s.runs}/${s.wickets}.`,text).then(a=>{run('UPDATE balls SET text=? WHERE seq=?',a.text,seq);cast({type:'commentary',seq,text:a.text})});
 return ball}
export const app=express();app.use(express.json({limit:'10kb'}));
const auth=role=>(req,res,next)=>{try{req.user=jwt.verify((req.headers.authorization||'').slice(7),SECRET)}catch{return res.status(401).json({error:'Please log in'})}
 if(role&&req.user.role!==role)return res.status(403).json({error:'Admin only'});next()};
const fail=(res,c,error)=>res.status(c).json({error});
const session=u=>({token:jwt.sign({id:u.id,name:u.name,role:u.role},SECRET,{expiresIn:'1d'}),user:{name:u.name,role:u.role}});
app.get('/api/health',(q_,res)=>res.json({ok:true}));
app.post('/api/signup',(req,res)=>{const{name,email,password}=req.body||{};
 if(![name,email,password].every(v=>typeof v==='string'&&v.trim())||password.length<8)return fail(res,400,'Enter name, email and a password of 8+ characters');
 try{run('INSERT INTO users(name,email,hash,role) VALUES(?,?,?,?)',name.slice(0,30),email.toLowerCase(),bcrypt.hashSync(password,10),'user')}catch{return fail(res,409,'Email already registered')}
 res.status(201).json(session(one('SELECT * FROM users WHERE email=?',email.toLowerCase())))});
app.post('/api/login',(req,res)=>{const u=one('SELECT * FROM users WHERE email=?',String(req.body?.email).toLowerCase());
 if(!u||!bcrypt.compareSync(String(req.body?.password),u.hash))return fail(res,401,'Wrong email or password');res.json(session(u))});
app.get('/api/match',(r,res)=>res.json(state()));
app.get('/api/balls',(req,res)=>res.json(+req.query.after?q('SELECT * FROM balls WHERE seq>? ORDER BY seq',+req.query.after):q('SELECT * FROM balls WHERE match_id=? ORDER BY seq',state().id)));
app.post('/api/predictions',auth(),(req,res)=>{const s=state(),t=req.body?.total;if(s.locked)return fail(res,423,'Predictions are locked');
 if(!Number.isInteger(t)||t<0||t>200)return fail(res,400,'Total must be 0 to 200');
 run('INSERT INTO predictions(user_id,match_id,total) VALUES(?,?,?) ON CONFLICT(user_id,match_id) DO UPDATE SET total=excluded.total',req.user.id,s.id,t);res.status(201).json({total:t})});
app.get('/api/leaderboard',(r,res)=>res.json(q('SELECT u.name,sum(p.points) points FROM predictions p JOIN users u ON u.id=p.user_id WHERE p.points IS NOT NULL GROUP BY u.id ORDER BY points DESC LIMIT 20')));
const last=new Map();
app.get('/api/chat',auth(),(r,res)=>res.json(q('SELECT c.id,u.name,c.message FROM chat c JOIN users u ON u.id=c.user_id ORDER BY c.id DESC LIMIT 30').reverse()));
app.post('/api/chat',auth(),(req,res)=>{const m=String(req.body?.message||'').trim();if(!m||m.length>200)return fail(res,400,'Message must be 1 to 200 characters');
 if(/\b(idiot|stupid|moron|hate|fuck\w*|shit\w*)\b/i.test(m))return fail(res,422,'Keep the chat respectful');
 if(Date.now()-(last.get(req.user.id)||0)<2000)return fail(res,429,'Wait 2 seconds between messages');last.set(req.user.id,Date.now());
 const id=Number(run('INSERT INTO chat(user_id,message,at) VALUES(?,?,?)',req.user.id,m,Date.now()).lastInsertRowid);const msg={id,name:req.user.name,message:m};cast({type:'chat',msg});res.status(201).json(msg)});
app.post('/api/ask',auth(),async(req,res)=>{const question=String(req.body?.question||'').slice(0,200);if(!question)return fail(res,400,'Ask a question');
 const s=state(),recent=q('SELECT over,text FROM balls WHERE match_id=? ORDER BY seq DESC LIMIT 6',s.id);
 const facts=`${s.batting} are ${s.runs}/${s.wickets} after ${s.overs} of ${s.maxOvers} overs. Recent: ${recent.map(b=>b.over+' '+b.text).join(' ')}`;
 res.json(await ai(`Answer using only this match data: ${facts}\nQuestion: ${question}`,facts))});
app.post('/api/admin/:action',auth('admin'),(req,res)=>{const a=req.params.action;
 if(a==='ball'){const o=req.body?.outcome;if(o!==undefined&&![0,1,2,3,4,6,'W','Wd'].includes(o))return fail(res,400,'Bad outcome');return res.json({ball:bowl(o),state:state()})}
 if(a==='reset'){run('UPDATE matches SET done=1');newMatch();cast({type:'reset',state:state()});return res.json(state())}
 fail(res,404,'Unknown action')});
app.use(express.static(new URL('../frontend/dist',import.meta.url).pathname));
export function start(port){const server=http.createServer(app);wss=new WebSocketServer({server,path:'/ws'});
 wss.on('connection',(ws,req)=>{const after=+new URL(req.url,'http://x').searchParams.get('after')||0;
  const s=state();const balls=after?q('SELECT * FROM balls WHERE seq>? ORDER BY seq',after):q('SELECT * FROM balls WHERE match_id=? ORDER BY seq',s.id);
  ws.send(JSON.stringify({type:'sync',state:s,balls}))});
 return server.listen(port)}
if(process.argv[1]?.endsWith('server.js')){start(E.PORT||3000);let wait=0;
 if(E.SIMULATE!=='off')setInterval(()=>{if(!state().done)return bowl();if(++wait>=20){wait=0;newMatch();cast({type:'reset',state:state()})}},3000)}
