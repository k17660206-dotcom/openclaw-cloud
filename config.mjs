import fs from 'node:fs'
import {randomBytes} from 'node:crypto'
import {chromium} from 'playwright'

const stateDirectory = process.env.OPENCLAW_STATE_DIR || process.cwd() + '/.state'
fs.mkdirSync(stateDirectory, {recursive: true, mode: 0o700})
const tokenFile = stateDirectory + '/token'
if (!fs.existsSync(tokenFile)) {
  fs.writeFileSync(tokenFile, randomBytes(32).toString('hex'), {mode: 0o600})
}
const codespace = process.env.CODESPACE_NAME
const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev'
const origin = codespace
  ? 'https://' + codespace + '-18789.' + domain
  : 'http://127.0.0.1:18789'
const allowedOrigins = [origin, 'http://127.0.0.1:18789']
if (process.env.OPENCLAW_PREVIEW_ORIGIN) {
  allowedOrigins.push(new URL(process.env.OPENCLAW_PREVIEW_ORIGIN).origin)
}
const useOpenRouter = Boolean(process.env.OPENROUTER_API_KEY)
const modelId = useOpenRouter ? 'openrouter/free' : 'apertus'
const modelReference = 'freecloud/' + modelId
const config = {
  gateway: {
    mode: 'local',
    bind: 'loopback',
    port: 18789,
    auth: {mode: 'token', token: fs.readFileSync(tokenFile, 'utf8')},
    controlUi: {allowedOrigins}
  },
  agents: {
    defaults: {
      model: {primary: modelReference, fallbacks: []},
      models: {[modelReference]: {}},
      workspace: stateDirectory + '/workspace'
    },
    entries: {
      main: {identity: {name: 'Джарвис', theme: 'Личный помощник', emoji: '🤖'}}
    }
  },
  models: {
    providers: {
      freecloud: {
        baseUrl: useOpenRouter ? 'https://openrouter.ai/api/v1' : 'http://127.0.0.1:17891/v1',
        api: 'openai-completions',
        apiKey: useOpenRouter ? '${OPENROUTER_API_KEY}' : 'anonymous',
        models: [{
          id: modelId,
          name: useOpenRouter ? 'OpenRouter Free' : 'Apertus · AI Horde',
          // The adapter accepts OpenClaw's full envelope and forwards a short chat excerpt.
          contextWindow: 32768,
          maxTokens: useOpenRouter ? 2048 : 192
        }]
      }
    }
  },
  tools: {
    profile: 'minimal',
    deny: ['message', 'browser', 'exec', 'write', 'edit', 'cron', 'sessions_send']
  },
  browser: {
    enabled: true,
    headless: true,
    executablePath: process.env.CHROME_BIN || chromium.executablePath()
  },
  channels: {
    whatsapp: {enabled: false, dmPolicy: 'disabled', groupPolicy: 'disabled'}
  },
  plugins: {
    load: {paths: [process.cwd() + '/node_modules/@openclaw/whatsapp']},
    entries: {whatsapp: {enabled: false}}
  }
}
fs.writeFileSync(stateDirectory + '/openclaw.json', JSON.stringify(config, null, 2), {mode: 0o600})
console.log(origin)
