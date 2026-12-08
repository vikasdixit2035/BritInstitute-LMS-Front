import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
const base=import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
type Item={_id:string;topic:string;classNumber?:string;classDate?:string;duration?:number;instructor?:{name:string};student?:{name:string};batch?:{name:string};rating?:number;explanation?:string;doubts?:string;difficulties?:string;suggestions?:string};
async function request(path:string,body?:unknown){
 const r=await fetch(`${base}/class-feedback${path}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${localStorage.getItem('brit_token')}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok||!data.success)throw new Error(data.message||'Request failed');return data;
}
export default function ClassFeedbackPopup(){
 const {user}=useAuth();const [items,setItems]=useState<Item[]>([]);const [dismissed,setDismissed]=useState<string[]>([]);const [rating,setRating]=useState(0);const [extra,setExtra]=useState([0,0,0,0]);const [additional,setAdditional]=useState('');const [difficulties,setDifficulties]=useState('');const [suggestions,setSuggestions]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{setItems([]);setDismissed([]);if(user?.role!=='student')return;let active=true;const load=async()=>{try{const d=await request('/me');if(active)setItems(d.feedback);}catch(e){console.error(e);}};void load();const timer=window.setInterval(load,15000);return()=>{active=false;window.clearInterval(timer);};},[user]);
 const item=items.find(i=>!dismissed.includes(i._id));
 useEffect(()=>{setRating(0);setExtra([0,0,0,0]);setAdditional('');setDifficulties('');setSuggestions('');setError('');},[item?._id]);
 
 if(user?.role!=='student') return null;

 if(!item) return (
   <div
     className="feedback-access-panel"
     style={{
       position:'fixed',
       bottom:100,
       right:24,
       zIndex:900,
       width:260,
       maxWidth:'calc(100vw - 48px)',
       padding:16,
       background:'#fff',
       color:'#17365d',
       border:'1px solid #d4af37',
       borderRadius:14,
       boxShadow:'0 5px 20px #0002'
     }}
   >
     <strong>⭐ Class & Teacher Feedback</strong>

     <p style={{fontSize:13,margin:'8px 0'}}>
       {items.length} pending feedback form(s)
     </p>

     <button
       type="button"
       onClick={()=>setDismissed([])}
       disabled={!items.length}
       style={{
         background:'#17365d',
         color:'#fff',
         padding:'10px 14px',
         border:0,
         borderRadius:8,
         width:'100%',
         cursor:items.length?'pointer':'default',
         opacity:items.length?1:0.6
       }}
     >
       {items.length?'Fill Feedback':'No Pending Feedback'}
     </button>
   </div>
 );

 return <div role="dialog" aria-label="Class feedback" style={{position:'fixed',inset:0,zIndex:10000,background:'#0005',display:'grid',placeItems:'center',padding:16}}><form onSubmit={async e=>{e.preventDefault();if(busy||!rating||extra.some(v=>!v))return;setBusy(true);setError('');try{await request('/'+item._id,{rating,teacherRating:extra[0],practicalRating:extra[1],doubtsRating:extra[2],paceRating:extra[3],additional,difficulties,suggestions});setItems(old=>old.filter(i=>i._id!==item._id));}catch(e){setError(e instanceof Error?e.message:'Submission failed');}finally{setBusy(false);}}} style={{background:'white',color:'#17365d',padding:24,borderRadius:16,width:'100%',maxWidth:480,maxHeight:'90vh',overflow:'auto',display:'grid',gap:12,boxSizing:'border-box'}}>
 <h2 style={{margin:0}}>Class & Teacher Feedback</h2><strong>Class {item.classNumber??'—'} — {item.topic}</strong><span>Class date: {item.classDate?new Date(item.classDate).toLocaleString('en-GB',{timeZone:'Europe/London'}):'Unavailable'} (UK)</span><span>Batch: {item.batch?.name||'—'}</span><span>Duration: {item.duration??'—'} minutes</span><span>Teacher: {item.instructor?.name||'Not assigned'}</span><label>How was today's class?</label><div>{[1,2,3,4,5].map(n=><button key={n} type="button" aria-label={`${n} stars`} aria-pressed={rating===n} onClick={()=>setRating(n)} style={{fontSize:30,color:n<=rating?'#b58a24':'#999',background:'transparent',border:0,cursor:'pointer'}}>★</button>)}</div>
 {['Teacher explanation','Practical demonstrations','Doubt resolution','Teaching pace'].map((q,i)=><div key={q}><label>{q}</label><div>{[1,2,3,4,5].map(n=><button key={n} type="button" aria-label={`${q}: ${n} stars`} aria-pressed={extra[i]===n} onClick={()=>setExtra(old=>old.map((v,j)=>j===i?n:v))} style={{fontSize:26,color:n<=extra[i]?'#b58a24':'#999',background:'transparent',border:0}}>★</button>)}</div></div>)}
 <label>Any difficulties?<textarea maxLength={2000} rows={3} value={difficulties} onChange={e=>setDifficulties(e.target.value)} placeholder="Tell us what difficulties you faced today..." style={{display:'block',width:'100%'}}/></label><label>Suggestions for your teacher<textarea maxLength={2000} rows={2} value={suggestions} onChange={e=>setSuggestions(e.target.value)} placeholder="What could your teacher improve?" style={{display:'block',width:'100%'}}/></label><label>Additional comments<textarea maxLength={2000} rows={2} value={additional} onChange={e=>setAdditional(e.target.value)} placeholder="Any other feedback?" style={{display:'block',width:'100%'}}/></label>{error&&<p role="alert">{error}</p>}<button disabled={busy||!rating||extra.some(v=>!v)} type="submit" style={{background:'#17365d',color:'white',padding:12,border:0,borderRadius:8}}> {busy?'Submitting...':'Submit Feedback'}</button><button disabled={busy} type="button" onClick={()=>setDismissed(old=>[...old,item._id])}>Maybe later</button></form></div>;
}