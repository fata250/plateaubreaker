// Deterministic 16-week demo athlete in exact Hevy API workout shape
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
const LIFTS=[
 ['Bench Press (Barbell)','Chest',80,0.55,10],['Squat (Barbell)','Legs',110,0.9,6],
 ['Deadlift (Barbell)','Back',140,0.25,14],['Overhead Press (Barbell)','Shoulders',50,0.08,8],
 ['Barbell Row','Back',70,0.45,4],['Romanian Deadlift','Legs',90,0.6,12],
 ['Incline Bench Press (Dumbbell)','Chest',32,0.3,2],['Lat Pulldown (Cable)','Back',65,0.5,6],
 ['Leg Press','Legs',180,1.4,4],['Bicep Curl (Dumbbell)','Biceps',16,0.12,10],
 ['Triceps Pushdown','Triceps',30,0.2,8],['Lateral Raise (Dumbbell)','Shoulders',12,0.03,12]];
export function sampleWorkouts(){
 seed=42;const out=[];const now=Date.now();
 for(let week=15;week>=0;week--)for(let day=0;day<4;day++){
  const date=new Date(now-(week*7+day*2)*864e5);
  const picks=Array.from({length:5},(_,i)=>LIFTS[(day*3+i)%LIFTS.length]);
  out.push({id:`demo-${week}-${day}`,title:['Push','Pull','Legs','Upper'][day],start_time:date.toISOString(),
   end_time:new Date(date.getTime()+65*6e4).toISOString(),
   exercises:picks.map(([title,muscle,base,gain,plateauWeek])=>{
     const effWeek=Math.min(15-week,plateauWeek); // progress stalls after plateauWeek
     const top=Math.round((base+gain*effWeek*(15/4)+(rnd()-.5)*2)/2.5)*2.5;
     return{title,muscle,exercise_template_id:title,sets:[0,1,2,3].map(i=>({
       index:i,type:i===0?'warmup':'normal',weight_kg:i===0?top*0.6:top-(i-1)*5,
       reps:i===0?8:Math.max(3,9-i+Math.round(rnd()*2)),rpe:i===0?null:+(7.5+i*0.5+rnd()*0.6).toFixed(1)}))};
   })});
 }
 return out;
}
