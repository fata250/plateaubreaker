// Write prescribed routine back into Hevy (requires modify-routine scope on the OAuth app)
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
 const cookie=Object.fromEntries((req.headers.cookie||'').split(';').map(s=>{const i=s.indexOf('=');return[s.slice(0,i).trim(),s.slice(i+1)]}));
 if(!cookie.hevy_access)return res.status(401).json({error:'not_connected',message:'Connect Hevy first, then send the routine.'});
 const routine=req.body?.routine;
 if(!routine?.exercises?.length)return res.status(400).json({error:'empty_routine'});
 const clean={routine:{title:String(routine.title||'PlateauBreaker — Next Session').slice(0,80),folder_id:null,
  notes:String(routine.notes||'Prescribed by PlateauBreaker').slice(0,500),
  exercises:routine.exercises.slice(0,12).map(e=>({exercise_template_id:e.exercise_template_id,superset_id:null,
   rest_seconds:Math.min(600,Math.max(0,+e.rest_seconds||120)),
   sets:(e.sets||[]).slice(0,8).map(s=>({type:['warmup','normal','failure','dropset'].includes(s.type)?s.type:'normal',
    weight_kg:s.weight_kg==null?null:+s.weight_kg,reps:s.reps==null?null:+s.reps,
    rep_range:s.rep_range?{start:+s.rep_range.start,end:+s.rep_range.end}:null}))}))}};
 const r=await fetch('https://api.hevyapp.com/v1/routines',{method:'POST',
  headers:{Authorization:`Bearer ${cookie.hevy_access}`,'Content-Type':'application/json'},
  body:JSON.stringify(clean)});
 const d=await r.json().catch(()=>({}));
 if(r.status===403)return res.status(403).json({error:'scope_or_limit',message:'Hevy refused the write — the app may need the modify-routine scope (reconnect after enabling it) or the account routine limit is full. Download the routine JSON instead.'});
 if(!r.ok)return res.status(r.status).json({error:'hevy_api',message:'Hevy API rejected the routine.',detail:d});
 const created=Array.isArray(d.routine)?d.routine[0]:d.routine;
 res.status(201).json({ok:true,routineId:created?.id||null,title:clean.routine.title});
}
