import assert from 'node:assert/strict'
import fs from 'node:fs'

const config = JSON.parse(fs.readFileSync('.state/openclaw.json', 'utf8'))
const anonymous = config.agents.defaults.model.primary === 'freecloud/apertus'
const key = process.env.OPENROUTER_API_KEY ||
  (fs.existsSync('.state/openrouter-key') && fs.readFileSync('.state/openrouter-key', 'utf8'))
if (!anonymous) assert(key, 'Missing OpenRouter credentials')
const base = config.models.providers.freecloud.baseUrl
if (!anonymous) {
  const catalog = await (await fetch(base + '/models')).json()
  const model = catalog.data.find(model => model.id === 'openrouter/free')
  for (const field of ['prompt', 'completion']) assert.equal(Number(model.pricing[field]), 0)
}
const response = await fetch(base + '/chat/completions', {
  method: 'POST',
  redirect: 'error',
  headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + (key || 'anonymous')},
  body: JSON.stringify({
    model: anonymous ? 'apertus' : 'openrouter/free',
    messages: [{role: 'user', content: 'Сколько будет два плюс два? Ответь одной цифрой.'}],
    max_tokens: 64
  }),
  signal: AbortSignal.timeout(160000)
})
assert(response.ok, 'Model returned HTTP ' + response.status)
const reply = await response.json()
assert(reply.choices?.[0]?.message?.content, 'No answer')
console.log('Model responded:', reply.choices[0].message.content)
