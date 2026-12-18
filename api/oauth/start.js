// Vercel/Cloudflare-compatible serverless: begin Hevy OAuth
import crypto from 'node:crypto';
export default function handler(req,res){
 const state=crypto.randomBytes(16).toString('hex');
 const redirect=`https://${req.headers.host}/api/oauth/callback`;
 res.setHeader('Set-Cookie',`hevy_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`);
 const url=`https://hevy.com/oauth/authorize?client_id=${process.env.HEVY_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirect)}&state=${state}`;
 res.writeHead(302,{Location:url});res.end();
}
