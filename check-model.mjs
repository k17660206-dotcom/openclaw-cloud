import assert from 'node:assert/strict'
import fs from 'node:fs'
const key=process.env.OPENROUTER_API_KEY || (fs.existsSync('.state/openrouter-key') && fs.readFileSync('.state/openrouter-key','utf8'))
assert(key,'Missing OPENROUTER_API_KEY')
const base='https://openrouter.ai/api/v1/'
const {data}=await (await fetch(base+'models')).json()
const model=data.find(m=>m.id==='openrouter/free')
for(const field of ['prompt','completion','request'])assert.equal(Number(model.pricing[field]??(field==='request'?0:NaN)),0)
const res=await fetch(base+'chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:model.id,messages:[{role:'user',content:'Reply only OK'}],max_tokens:64}),signal:AbortSignal.timeout(90000)})
assert(res.ok,'HTTP '+res.status)
const reply=await res.json()
assert(reply.choices?.[0]?.message?.content,'No answer')
console.log('Free model responded:',reply.model)
