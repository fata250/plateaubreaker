// Proxy: paginate all workouts (pageSize max 10) with bearer token from httpOnly cookie
export default async function handler(req,res){
 const cookie=Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')));
 if(!cookie.hevy_access)return res.status(401).json({error:'not_connected'});
 const workouts=[];let page=1,pageCount=1;
 while(page<=pageCount&&page<=60){
  const r=await fetch(`https://api.hevyapp.com/v1/workouts?page=${page}&pageSize=10`,
   {headers:{Authorization:`Bearer ${cookie.hevy_access}`}});
  if(!r.ok)return res.status(r.status).json({error:'hevy_api'});
  const d=await r.json();pageCount=d.page_count;workouts.push(...d.workouts);page++;
 }
 res.json({workouts});
}
