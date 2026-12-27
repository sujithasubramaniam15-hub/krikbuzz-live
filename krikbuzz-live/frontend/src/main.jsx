import React,{useState,useEffect,useRef} from 'react';import {createRoot} from 'react-dom/client';import './style.css';
async function api(path,body,token){const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(token&&{authorization:'Bearer '+token})},body:body&&JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
function App(){const[s,setS]=useState(),[balls,setBalls]=useState([]),[me,setMe]=useState(()=>JSON.parse(localStorage.getItem('me')||'null')),[chat,setChat]=useState([]),[board,setBoard]=useState([]),[note,setNote]=useState(''),[answer,setAnswer]=useState(''),[online,setOnline]=useState(false),seq=useRef(0);
 const add=list=>setBalls(old=>{const m=new Map(old.map(b=>[b.seq,b]));list.forEach(b=>{m.set(b.seq,b);seq.current=Math.max(seq.current,b.seq)});return[...m.values()].sort((a,b)=>b.seq-a.seq)});
 useEffect(()=>{let ws,timer,stop;const connect=()=>{ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws?after=${seq.current}`);
  ws.onopen=()=>setOnline(true);ws.onclose=()=>{setOnline(false);if(!stop)timer=setTimeout(connect,2000)};
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.state)setS(m.state);if(m.balls)add(m.balls);if(m.ball)add([m.ball]);if(m.type==='reset')setBalls([]);
   if(m.type==='commentary')setBalls(b=>b.map(x=>x.seq===m.seq?{...x,text:m.text}:x));if(m.type==='chat')setChat(c=>[...c,m.msg])}};connect();return()=>{stop=1;clearTimeout(timer);ws.close()}},[]);
 useEffect(()=>{api('leaderboard').then(setBoard).catch(e=>setNote(e.message))},[s?.done]);
 useEffect(()=>{if(me)api('chat',null,me.token).then(setChat).catch(()=>logout())},[me]);
 const logout=()=>{localStorage.removeItem('me');setMe(null)};
 const submit=fn=>async e=>{e.preventDefault();const form=e.target,v=Object.fromEntries(new FormData(form,e.nativeEvent.submitter));setNote('');try{await fn(v);form.reset()}catch(x){setNote(x.message)}};
 if(!s)return <p className="load">{note||'Connecting to the match…'}</p>;
 const shown=balls.filter(b=>b.match_id===s.id);
 return <main><header><b>KrikBuzz Live</b><span>{online?'Live':'Reconnecting…'}</span>{me&&<button onClick={logout}>Log out {me.user.name}</button>}</header>
 <section className="score"><p>{s.teams.join(' v ')}</p><h1>{s.runs}/{s.wickets}</h1><p>{s.batting}, {s.overs} of {s.maxOvers} overs{s.done&&', innings complete'}</p>
 <div className="dots">{shown.slice(0,8).reverse().map(b=><i key={b.seq} className={b.wicket?'w':b.runs>=4?'f':''}>{b.wicket?'W':b.extra?'Wd':b.runs}</i>)}</div></section>
 {note&&<p role="alert">{note}</p>}
 <div className="grid"><section><h2>Ball by ball</h2>{!shown.length&&<p>Waiting for the first ball.</p>}<ul>{shown.map(b=><li key={b.seq}><b>{b.over}</b> {b.text}</li>)}</ul></section>
 <div>{!me?<section><h2>Join the match</h2><form onSubmit={submit(async v=>{const d=await api(v.mode,v);localStorage.setItem('me',JSON.stringify(d));setMe(d)})}>
  <input name="name" placeholder="Name (sign up only)"/><input name="email" type="email" placeholder="Email" required/><input name="password" type="password" placeholder="Password, 8+ characters" required/>
  <button name="mode" value="login">Log in</button><button name="mode" value="signup">Sign up</button></form></section>:<>
  <section><h2>Predict the total</h2>{s.locked?<p>Predictions locked after the first over.</p>:<form onSubmit={submit(async v=>{await api('predictions',{total:+v.total},me.token);setNote('Prediction saved')})}><input name="total" type="number" min="0" max="200" required/><button>Save prediction</button></form>}</section>
  <section><h2>Fan chat</h2><ul>{chat.map(c=><li key={c.id}><b>{c.name}</b> {c.message}</li>)}</ul>{!chat.length&&<p>Start the conversation.</p>}<form onSubmit={submit(v=>api('chat',v,me.token))}><input name="message" maxLength="200" required/><button>Send</button></form></section>
  <section><h2>Ask the Match</h2><form onSubmit={submit(async v=>{setAnswer('Thinking…');try{setAnswer((await api('ask',v,me.token)).text)}catch(x){setAnswer('');throw x}})}><input name="question" placeholder="What is the score?" required/><button>Ask</button></form><p>{answer}</p></section>
  {me.user.role==='admin'&&<section><h2>Admin</h2>{[0,1,4,6,'W','Wd'].map(o=><button key={o} onClick={()=>api('admin/ball',{outcome:o},me.token).catch(e=>setNote(e.message))}>{o}</button>)}<button onClick={()=>api('admin/reset',{},me.token).catch(e=>setNote(e.message))}>New match</button></section>}</>}
 <section><h2>Leaderboard</h2>{!board.length&&<p>Scores appear when an innings ends.</p>}<ol>{board.map((r,i)=><li key={i}>{r.name}: {r.points}</li>)}</ol></section></div></div></main>}
createRoot(document.getElementById('root')).render(<App/>);
