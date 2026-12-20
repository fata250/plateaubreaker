// PlateauBreaker analytics engine — pure functions, works on Hevy API workout shape
export const e1rm=(w,r)=>r<=1?w:w*(1+r/30); // Epley
export function slope(pts){if(pts.length<2)return 0;const n=pts.length,mx=pts.reduce((a,p)=>a+p[0],0)/n,my=pts.reduce((a,p)=>a+p[1],0)/n;let num=0,den=0;for(const[x,y]of pts){num+=(x-mx)*(y-my);den+=(x-mx)**2}return den?num/den:0}
const MUSCLE_MAP=[[/bench|chest|fly|dip/i,'Chest'],[/squat|leg|lunge|calf/i,'Legs'],[/deadlift|row|pulldown|pull.?up|lat/i,'Back'],[/overhead|shoulder|lateral raise|press \(barbell\)/i,'Shoulders'],[/curl/i,'Biceps'],[/triceps|pushdown/i,'Triceps']];
export const muscleOf=e=>e.muscle||MUSCLE_MAP.find(([re])=>re.test(e.title))?.[1]||'Other';
export function analyze(workouts){
 const ex={};let tonnage=0,sets=0;
 const sorted=[...workouts].sort((a,b)=>new Date(a.start_time)-new Date(b.start_time));
 for(const w of sorted)for(const e of w.exercises||[]){
   ex[e.title]??={title:e.title,muscle:muscleOf(e),templateId:e.exercise_template_id||null,sessions:[],best:0,volume:0};
   let best=0,vol=0,rpes=[];
   for(const s of e.sets||[]){if(s.type==='warmup')continue;const v=(s.weight_kg||0)*(s.reps||0);vol+=v;tonnage+=v;sets++;best=Math.max(best,e1rm(s.weight_kg||0,s.reps||0));if(s.rpe)rpes.push(s.rpe)}
   const topSet=(e.sets||[]).filter(x=>x.type!=='warmup').sort((a,b)=>e1rm(b.weight_kg||0,b.reps||0)-e1rm(a.weight_kg||0,a.reps||0))[0];
   if(best)ex[e.title].sessions.push({date:w.start_time,e1rm:best,vol,topWeight:topSet?.weight_kg||0,topReps:topSet?.reps||0,rpe:rpes.length?rpes.reduce((a,b)=>a+b)/rpes.length:null});
   ex[e.title].best=Math.max(ex[e.title].best,best);ex[e.title].volume+=vol;
 }
 const lifts=Object.values(ex).map(l=>{
   const s=l.sessions,recent=s.slice(-6);
   const sl=slope(recent.map((p,i)=>[i,p.e1rm])); // kg/session
   const first=s[0]?.e1rm||0,last=s.at(-1)?.e1rm||0;
   const plateau=s.length>=5&&Math.abs(sl)<0.35;
   const rpeTrend=slope(s.slice(-6).filter(p=>p.rpe).map((p,i)=>[i,p.rpe]));
   const forecast=last+sl*8;
   let rx;
   const topW=s.at(-1)?.topWeight||last*0.8;
   if(plateau)rx={action:'Break plateau',load:Math.round(topW*0.85/2.5)*2.5,sets:4,reps:8,detail:`Pause reps 2s at ${Math.round(topW*0.85/2.5)*2.5}kg × 8, then 2 back-off sets. Deload in 2 weeks if e1RM stays flat.`};
   else if(sl>0.8)rx={action:'Push',load:Math.round((topW+2.5)/2.5)*2.5,sets:4,reps:6,detail:`Add +2.5kg → ${Math.round((topW+2.5)/2.5)*2.5}kg × 6. Projected e1RM in 8 sessions: ${forecast.toFixed(1)}kg.`};
   else if(sl<0)rx={action:'Recover',load:Math.round(topW*0.9/2.5)*2.5,sets:3,reps:8,detail:`Trend is down (${sl.toFixed(2)}kg/session) — rebuild at ${Math.round(topW*0.9/2.5)*2.5}kg × 8, leave 2 reps in reserve.`};
   else rx={action:'Build',load:Math.round(topW/2.5)*2.5,sets:4,reps:8,detail:`Hold ${Math.round(topW/2.5)*2.5}kg, add 1 rep to top set before adding weight.`};
   return{...l,slope:sl,plateau,rpeTrend,gain:first?((last-first)/first*100):0,last,forecast,rx};
 }).sort((a,b)=>b.volume-a.volume);
 const muscle={};for(const l of lifts)muscle[l.muscle]=(muscle[l.muscle]||0)+l.volume;
 const push=(muscle.Chest||0)+(muscle.Shoulders||0)+(muscle.Triceps||0);
 const pull=(muscle.Back||0)+(muscle.Biceps||0);
 const weeks={};for(const w of sorted){const d=new Date(w.start_time);const k=d.toISOString().slice(0,10);weeks[k]=(weeks[k]||0)+1}
 const fatigue=lifts.reduce((a,l)=>a+Math.max(0,l.rpeTrend),0);
 const score=Math.max(5,Math.min(98,Math.round(72+lifts.filter(l=>l.slope>0.35).length*4-lifts.filter(l=>l.plateau).length*7-fatigue*6)));
 return{lifts,muscle,pushPull:pull?push/pull:0,tonnage,sets,workouts:sorted.length,score,
   plateaus:lifts.filter(l=>l.plateau),
   verdict:score>=75?'Progressing — keep pushing top sets':score>=55?'Mixed — plateaus need targeted volume':'Stalled — deload + rebuild recommended'};
}
