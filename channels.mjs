import {chromium} from 'playwright'
const service=process.argv[2]
const urls={whatsapp:'https://web.whatsapp.com/',max:'https://web.max.ru/',instagram:'https://www.instagram.com/',facebook:'https://www.facebook.com/'}
if(service==='max-bot'){
 if(!process.env.MAX_BOT_TOKEN)throw Error('MAX_BOT_TOKEN required')
 const res=await fetch('https://platform-api.max.ru/me',{headers:{Authorization:process.env.MAX_BOT_TOKEN},redirect:'error'})
 if(!res.ok)throw Error('MAX HTTP '+res.status)
 console.log('MAX bot identity verified')
}else{
 if(!Object.hasOwn(urls,service))throw Error('Choose whatsapp, max, max-bot, instagram or facebook')
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN})
 try{
 const page=await browser.newPage()
 await page.route('**/*',route=>['GET','HEAD'].includes(route.request().method())?route.continue():route.abort())
 await page.routeWebSocket('**/*',ws=>ws.close())
 const res=await page.goto(urls[service],{waitUntil:'domcontentloaded',timeout:30000})
 console.log(service,res.status(),await page.title())
 if(!res.ok)process.exitCode=1
 }finally{await browser.close()}
}
