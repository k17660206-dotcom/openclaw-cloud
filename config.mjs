import fs from 'node:fs'
import {randomBytes} from 'node:crypto'
import {chromium} from 'playwright'
const {OPENCLAW_STATE_DIR:d,CODESPACE_NAME:n,GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:domain}=process.env
fs.mkdirSync(d,{recursive:true,mode:0o700})
const tokenFile=d+'/token'
if(!fs.existsSync(tokenFile))fs.writeFileSync(tokenFile,randomBytes(32).toString('hex'),{mode:0o600})
const origin=n?'https://'+n+'-18789.'+(domain||'app.github.dev'):'http://127.0.0.1:18789'
const id='openrouter/free',model='freecloud/'+id
const config={
gateway:{mode:'local',bind:'loopback',port:18789,auth:{mode:'token',token:fs.readFileSync(tokenFile,'utf8')},controlUi:{allowedOrigins:[origin,'http://127.0.0.1:18789']}},
agents:{defaults:{model:{primary:model,fallbacks:[]},models:{[model]:{}},workspace:d+'/workspace'}},
models:{providers:{freecloud:{baseUrl:'https://openrouter.ai/api/v1',api:'openai-completions',apiKey:process.env.OPENROUTER_API_KEY?'$'+'{OPENROUTER_API_KEY}':undefined,models:[{id,name:'OpenRouter Free',contextWindow:32768,maxTokens:2048}]}}},
tools:{profile:'minimal',deny:['message','browser','exec','write','edit','cron','sessions_send']},
browser:{enabled:true,headless:true,executablePath:process.env.CHROME_BIN||chromium.executablePath()},
channels:{whatsapp:{enabled:false,dmPolicy:'disabled',groupPolicy:'disabled'}},
plugins:{load:{paths:[process.cwd()+'/node_modules/@openclaw/whatsapp']},entries:{whatsapp:{enabled:false}}}
}
fs.writeFileSync(d+'/openclaw.json',JSON.stringify(config,null,2),{mode:0o600})
console.log(origin)
