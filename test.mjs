import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const config=JSON.parse(fs.readFileSync('.state/openclaw.json'))
assert.equal(config.channels.whatsapp.enabled,false)
assert.deepEqual(config.agents.defaults.model.fallbacks,[])
assert.ok(['freecloud/openrouter/free','freecloud/apertus'].includes(config.agents.defaults.model.primary))
const url='http://127.0.0.1:18789'
assert.ok((await fetch(url+'/healthz')).ok)
const browser=await chromium.launch({executablePath:config.browser.executablePath})
try{
 const page=await browser.newPage()
 await page.goto(url+'/#token='+config.gateway.auth.token)
 await page.waitForSelector('openclaw-app',{state:'attached'})
 await page.getByText('Connected',{exact:true}).first().waitFor({timeout:30000})
 const expected=config.agents.defaults.model.primary==='freecloud/apertus'?'Apertus · AI Horde':'OpenRouter Free'
 await page.getByText(expected,{exact:true}).first().waitFor()
 console.log(await page.title(),'Connected',expected)
}finally{await browser.close()}
