// Exchange code -> tokens server-side; tokens never reach browser JS
export default async function handler(req,res){
 const {code,state}=req.query;
 const cookie=Object.fromEntries((req.headers.cookie||'').split(';').filter(Boolean).map(s=>{const i=s.indexOf('=');return[s.slice(0,i).trim(),s.slice(i+1)]}));
 if(!code||state!==cookie.hevy_state)return res.status(400).send('Invalid state');
 const redirect=`https://${req.headers.host}/api/oauth/callback`;
 const r=await fetch('https://hevy.com/api/token',{method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirect,
   client_id:process.env.HEVY_CLIENT_ID,client_secret:process.env.HEVY_CLIENT_SECRET})});
 if(!r.ok)return res.status(502).send('Token exchange failed');
 const t=await r.json();
 res.setHeader('Set-Cookie',[
  `hevy_access=${t.access_token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`,
  `hevy_refresh=${t.refresh_token||''}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`]);
 res.writeHead(302,{Location:'/?connected=1'});res.end();
}
