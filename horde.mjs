// Loopback adapter for AI Horde's anonymous text completion API.
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'

const api = 'https://aihorde.net/api/v2/generate/text'
const model = 'koboldcpp/Apertus-v1.5-8B'
async function query(url, options) {
  const result = await fetch(url, {signal: AbortSignal.timeout(20000), ...options})
  if (!result.ok) throw Error('AI Horde HTTP ' + result.status)
  return result.json()
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/chat/completions') return res.writeHead(404).end()
  try {
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      if (raw.length > 1_000_000) return res.writeHead(413).end()
    }
    const body = JSON.parse(raw)
    // Only forward chat text. Keep OpenClaw's system instructions, tool results,
    // workspace files and attachments on this machine.
    const turns = body.messages.filter(m => ['user','assistant'].includes(m.role)).slice(-6)
    const lines = turns.map(m => {
      const text = typeof m.content === 'string' ? m.content :
        (m.content || []).filter(p => p.type === 'text').map(p => p.text).join(' ')
      if (text.startsWith('OpenClaw runtime context:')) return ''
      const cleanText = text
        .replace(/^\[[^\]\n]+\]\s*/, '')
        .replace(/^Conversation info: ⟦openclaw:ctx⟧\n```json\n[\s\S]*?\n```\s*/, '')
        .replace(/\nRuntime: name=[\s\S]*$/, '')
        .replace(/^Current time:.*$/gmi, '')
        .trim()
      return (m.role === 'user' ? 'User: ' : 'Assistant: ') + cleanText
    })
    const prompt = 'Ты Джарвис, личный помощник. Отвечай по-русски, ясно и кратко. Помогай с вопросами, текстами и планированием. У тебя нет доступа к аккаунтам или управлению компьютером. Не утверждай, что выполнил действие вне этого чата.\n' + lines.filter(Boolean).join('\n').slice(-4000) + '\nAssistant:'
    const job = await query(api + '/async', {method:'POST',
      headers:{'Content-Type':'application/json',apikey:'0000000000','Client-Agent':'openclaw-cloud:1.0:personal'},
      body:JSON.stringify({models:[model], prompt, params:{max_length:192,max_context_length:4096,stop_sequence:['\nUser:','\nAssistant:']}})
    })
    let answer
    for (let i = 0; i < 60; i++) {
      await delay(2000)
      const status = await query(api + '/status/' + encodeURIComponent(job.id))
      if (status.faulted || status.is_possible === false) throw Error('AI Horde has no available worker')
      if (status.done) {
        answer = status.generations[0]?.text?.trim()
        break
      }
    }
    if (!answer) throw Error('AI Horde timed out or returned an empty answer')
    const meta = {id:'chatcmpl-'+randomUUID(),model:body.model,created:Math.floor(Date.now()/1000)}
    if (!body.stream) {
      res.writeHead(200,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({...meta,object:'chat.completion',choices:[{index:0,message:{role:'assistant',content:answer},finish_reason:'stop'}]}))
    }
    res.writeHead(200,{'Content-Type':'text/event-stream'})
    for (const [delta,finish_reason] of [[{role:'assistant',content:answer},null],[{},'stop']]) {
      res.write('data: '+JSON.stringify({...meta,object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]})+'\n\n')
    }
    res.end('data: [DONE]\n\n')
  } catch (error) {
    res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:{message:error.message}}))
  }
})
server.listen(17891, '127.0.0.1')
