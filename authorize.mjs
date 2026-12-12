import http from 'node:http'
import {createHash, randomBytes} from 'node:crypto'
import {writeFile} from 'node:fs/promises'

const port = 18790
const name = process.env.CODESPACE_NAME
const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev'
const origin = name ? `https://${name}-${port}.${domain}` : `http://localhost:${port}`
const gateway = name ? `https://${name}-18789.${domain}` : 'http://localhost:18789'
const attempts = new Map()
const random = () => randomBytes(32).toString('base64url')
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, origin)
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  if (req.method !== 'GET') return res.writeHead(405).end()
  if (url.pathname === '/') {
    const state = random()
    const verifier = random()
    attempts.set(state, verifier)
    setTimeout(() => attempts.delete(state), 600_000).unref()
    const login = new URL('https://openrouter.ai/auth')
    login.search = new URLSearchParams({
      callback_url: origin + '/callback', state, code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      key_label: 'OpenClaw Free'
    })
    res.setHeader('Set-Cookie', 'oc_state=' + state + '; Path=/callback; HttpOnly; SameSite=Lax; Max-Age=600' + (name ? '; Secure' : ''))
    return res.writeHead(302, {Location: login.href}).end()
  }
  if (url.pathname !== '/callback') return res.writeHead(404).end()
  const state = url.searchParams.get('state')
  const verifier = attempts.get(state)
  const code = url.searchParams.get('code')
  if (!verifier || !code || !req.headers.cookie?.split('; ').includes('oc_state=' + state)) {
    return res.writeHead(400).end('Откройте порт 18790 и подтвердите вход ещё раз.')
  }
  attempts.delete(state)
  try {
    const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code, code_verifier: verifier, code_challenge_method: 'S256'})
    })
    if (!response.ok) throw Error()
    const {key} = await response.json()
    if (typeof key !== 'string' || !key.startsWith('sk-or-') || /\s/.test(key)) throw Error()
    await writeFile('.state/openrouter-key', key, {mode: 0o600, flag: 'wx'})
    res.end('Модель подключена. Шлюз запускается. Откройте ' + gateway + ' через минуту.')
    server.close()
  } catch {
    res.writeHead(502).end('Обмен кода не завершён. Откройте порт 18790 и повторите вход.')
  }
})
server.listen(port, '127.0.0.1', () => console.log('OpenRouter login:', origin))
