// Hevy app webhook: verify HMAC-SHA256 signature, ack <5s
import crypto from 'node:crypto';
export const config={api:{bodyParser:false}};
export default async function handler(req,res){
 const chunks=[];for await(const c of req)chunks.push(c);
 const body=Buffer.concat(chunks);
 const expected='sha256='+crypto.createHmac('sha256',process.env.HEVY_CLIENT_SECRET).update(body).digest('hex');
 const got=req.headers['hevy-signature']||'';
 if(got.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(expected)))
  return res.status(401).end();
 const {workoutId,userId}=JSON.parse(body);
 // TODO production: enqueue re-analysis + push "new plateau check" notification
 console.log('workout saved',workoutId,userId);
 res.status(200).end();
}
