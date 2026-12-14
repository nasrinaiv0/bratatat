import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'

// Anonymous, expiring capabilities bind both transports to a server-minted
// seat key. No cookie, persistent identifier or network address in the token.
export function access(required){
 const secret=randomBytes(32)
 const sign=data=>createHmac('sha256',secret).update(data).digest('base64url')
 const buckets=new Map()
 return {
  issue(){
   const key=randomBytes(16).toString('hex'),expires=Date.now()+3600000
   return {key,expires,signature:sign(key+'.'+expires)}
  },
  verify(body){
   if(!required)return true
   if(typeof body?.key!=='string'||body.key.length!==32||!Number.isSafeInteger(body.expires)||body.expires<Date.now()||typeof body.signature!=='string')return false
   const expected=Buffer.from(sign(body.key+'.'+body.expires)),actual=Buffer.from(body.signature)
   return expected.length===actual.length&&timingSafeEqual(expected,actual)
  },
  allow(id,limit,now=Date.now()){
   let bucket=buckets.get(id)
   if(!bucket||bucket.until<=now){
    if(buckets.size>10000){
     for(const [key,b] of buckets)if(b.until<=now)buckets.delete(key)
     if(buckets.size>10000)return false
    }
    bucket={until:now+1000,n:0};buckets.set(id,bucket)
   }
   return ++bucket.n<=limit
  }
 }
}
