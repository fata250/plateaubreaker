// Write prescribed routine back into Hevy (requires modify-routine scope on the OAuth app)
// Demo/unknown exercise ids are resolved to real Hevy catalog ids by title before posting.
const parseCookies=h=>Object.fromEntries((h||'').split(';').filter(Boolean).map(s=>{const i=s.indexOf('=');return[s.slice(0,i).trim(),s.slice(i+1)]}));
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const base=s=>norm(String(s||'').replace(/\([^)]*\)/g,''));
const isRealId=id=>/^[a-f0-9]{8}$/i.test(id||'')||/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||'');
// Demo titles -> likely Hevy catalog titles
const ALIASES={
 'barbell row':['bent over row barbell','bent over row','barbell bent over row'],
 'romanian deadlift':['romanian deadlift barbell','romanian deadlift'],
 'leg press':['leg press machine','leg press'],
 'triceps pushdown':['triceps pushdown cable','triceps pushdown','cable triceps pushdown'],
 'lat pulldown cable':['lat pulldown cable','lat pulldown'],
};
async function catalog(token){
 const out=[];let page=1,pageCount=1;
 while(page<=pageCount&&page<=20){
  const r=await fetch(`https://api.hevyapp.com/v1/exercise_templates?page=${page}&pageSize=100`,
   {headers:{Authorization:`Bearer ${token}`}});
  if(!r.ok){console.error('hevy catalog fetch failed',r.status);break}
  const d=await r.json().catch(()=>({}));
  const list=d.exercise_templates||d.exerciseTemplates||d.templates||[];
  out.push(...list);pageCount=d.page_count||d.pageCount||1;page++;
 }
 return out;
}
function resolveId(ex,cat){
 if(isRealId(ex.exercise_template_id))return ex.exercise_template_id;
 const title=ex.title||ex.exercise_template_id;
 const wanted=[norm(title),...(ALIASES[norm(title)]||[]),...(ALIASES[base(title)]||[])];
 for(const w of wanted){const hit=cat.find(t=>norm(t.title)===w);if(hit)return hit.id}
 const b=base(title);
 const hit=cat.find(t=>base(t.title)===b)||cat.find(t=>norm(t.title).startsWith(b+' ')||b.startsWith(base(t.title)+' '));
 return hit?.id||null;
}
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
 const cookie=parseCookies(req.headers.cookie);
 if(!cookie.hevy_access)return res.status(401).json({error:'not_connected',message:'Connect Hevy first, then send the routine.'});
 const routine=req.body?.routine;
 if(!routine?.exercises?.length)return res.status(400).json({error:'empty_routine'});
 const exercises=routine.exercises.slice(0,12);
 let cat=[];
 if(exercises.some(e=>!isRealId(e.exercise_template_id)))cat=await catalog(cookie.hevy_access);
 const resolved=[];
 for(const e of exercises){
  const id=resolveId(e,cat);
  if(!id){
   const name=e.title||e.exercise_template_id;
   console.error('hevy exercise not in catalog',name,'catalog size',cat.length);
   return res.status(422).json({error:'unknown_exercise',message:`Hevy has no exercise template matching "${name}". Rename it in Hevy or download the routine JSON instead.`,detail:{exercise:name,catalog_size:cat.length}});
  }
  resolved.push({...e,exercise_template_id:id});
 }
 const clean={routine:{title:String(routine.title||'PlateauBreaker — Next Session').slice(0,80),folder_id:null,
  notes:String(routine.notes||'Prescribed by PlateauBreaker').slice(0,500),
  exercises:resolved.map(e=>({exercise_template_id:e.exercise_template_id,superset_id:null,
   rest_seconds:Math.min(600,Math.max(0,+e.rest_seconds||120)),
   sets:(e.sets||[]).slice(0,8).map(s=>({type:['warmup','normal','failure','dropset'].includes(s.type)?s.type:'normal',
    weight_kg:s.weight_kg==null?null:+s.weight_kg,reps:s.reps==null?null:+s.reps,
    rep_range:s.rep_range?{start:+s.rep_range.start,end:+s.rep_range.end}:null}))}))}};
 const r=await fetch('https://api.hevyapp.com/v1/routines',{method:'POST',
  headers:{Authorization:`Bearer ${cookie.hevy_access}`,'Content-Type':'application/json'},
  body:JSON.stringify(clean)});
 const d=await r.json().catch(()=>({}));
 if(!r.ok)console.error('hevy routine write failed',r.status,JSON.stringify(d).slice(0,500));
 const detailMsg=d?.message||d?.error||'';
 if(r.status===403)return res.status(403).json({error:'scope_or_limit',message:'Hevy refused the write — reconnect Hevy to grant the modify-routine scope, or the account routine limit is full. Download the routine JSON instead.'+(detailMsg?` Hevy said: ${detailMsg}`:''),detail:d});
 if(!r.ok)return res.status(r.status).json({error:'hevy_api',message:'Hevy API rejected the routine.'+(detailMsg?` Hevy said: ${detailMsg}`:''),detail:d});
 const created=Array.isArray(d.routine)?d.routine[0]:d.routine;
 res.status(201).json({ok:true,routineId:created?.id||null,title:clean.routine.title});
}
