import{analyze}from'./analytics.js';import{sampleWorkouts}from'./sample-data.js';
const $=id=>document.getElementById(id);
function render(workouts){
 const r=analyze(workouts);$('app').hidden=false;
 $('score').textContent=r.score+'/100';$('verdict').textContent=r.verdict;
 $('wcount').textContent=r.workouts;$('tonnage').textContent=(r.tonnage/1000).toFixed(1)+' t';
 $('sets').textContent=r.sets+' working sets';
 $('pushpull').textContent=r.pushPull.toFixed(2)+' : 1';
 $('ppnote').textContent=r.pushPull>1.25?'Push-dominant — add rows/pulldowns':r.pushPull<0.8?'Pull-dominant':'Balanced';
 $('plateaus').innerHTML=r.plateaus.length?r.plateaus.map(l=>`<div class="card alert"><b>${l.title}</b><p>e1RM flat at ${l.last.toFixed(1)}kg (${l.slope>=0?'+':''}${l.slope.toFixed(2)} kg/session over last 6).</p><p>${l.rx.detail}</p></div>`).join(''):'<div class="card">No plateaus detected 🎉</div>';
 document.querySelector('#lifts tbody').innerHTML=r.lifts.map(l=>`<tr><td><b>${l.title}</b><br><small>${l.muscle}</small></td>
 <td>${l.last.toFixed(1)}kg</td><td class="${l.plateau?'flat':'up'}">${l.slope>=0?'+':''}${l.slope.toFixed(2)}kg ${l.plateau?'⚠ plateau':'↗'}</td>
 <td>+${l.gain.toFixed(1)}%</td><td>${l.forecast.toFixed(1)}kg</td><td><b>${l.rx.action}:</b> ${l.rx.detail}</td></tr>`).join('');
 const max=Math.max(...Object.values(r.muscle));
 $('muscles').innerHTML=Object.entries(r.muscle).sort((a,b)=>b[1]-a[1]).map(([m,v])=>`<div class="bar"><span>${m}</span><i style="width:${v/max*100}%"></i><span>${(v/1000).toFixed(1)}t</span></div>`).join('');
 draw(r.lifts.slice(0,5));
 $('app').scrollIntoView({behavior:'smooth'});
}
function draw(lifts){
 const c=$('chart'),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);
 const colors=['#3ddc84','#2ea8ff','#ffb86b','#ff7ab6','#b48cff'];
 lifts.forEach((l,li)=>{
  const pts=l.sessions.map(s=>s.e1rm),min=Math.min(...pts)*0.92,max=Math.max(...pts)*1.05;
  x.strokeStyle=colors[li];x.lineWidth=3;x.beginPath();
  pts.forEach((p,i)=>{const px=50+i/(pts.length-1)*(c.width-100),py=c.height-40-(p-min)/(max-min)*(c.height-90);i?x.lineTo(px,py):x.moveTo(px,py)});
  x.stroke();x.fillStyle=colors[li];x.font='15px sans-serif';x.fillText(l.title,55,28+li*22);
 });
}
$('demoBtn').onclick=()=>render(sampleWorkouts());
async function loadReal(){
 const r=await fetch('/api/hevy');if(!r.ok)throw 0;const d=await r.json();
 if(!d.workouts?.length){render(sampleWorkouts());$('verdict').textContent='Connected ✓ — no workouts in your Hevy yet, showing demo athlete. Log a workout in Hevy and reconnect.';$('connectBtn').textContent='Connected ✓';return}
 render(d.workouts);$('connectBtn').textContent='Connected ✓';
}
$('connectBtn').onclick=()=>loadReal().catch(()=>location.href='/api/oauth/start');
if(new URLSearchParams(location.search).has('connected'))loadReal().catch(()=>render(sampleWorkouts()));
else render(sampleWorkouts());
