// 독립 브라우저 컨텍스트를 넘기면 실제 HTML 조작도 검사합니다.
import fs from 'node:fs/promises'
import vm from 'node:vm'
import path from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {exercise} from './flows.mjs'
import {edge} from './edge.mjs'

export async function verify(context,root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')){
  const ts=createRequire(path.join(root,'../package.json'))('typescript')
  const read=file=>fs.readFile(path.resolve(root,file),'utf8')
  const raw=await Promise.all(['20261126','20261127','20261129','20261130','20261203'].map(d=>read('../data/realtime/log_'+d+'.csv')))
  const src=await Promise.all(['src/lib/data.ts','src/lib/rules.ts','tests/rules.test.ts'].map(read))
  const javascript=ts.transpileModule(src.join('\n'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText
  const report=[]
  vm.runInNewContext(javascript,{report,raw},{timeout:15000})
  const failed=report.filter(x=>x.failed)
  if(!report.length||failed.length)throw Error('규칙 검사 실패 '+JSON.stringify(failed))
  const screens=[]
  if(context){
    const url=pathToFileURL(path.join(root,'parol.html')).href
    for(const [width,height] of [[1440,960],[768,1024],[390,844],[375,812]]){
      const page=await context.newPage(), issues=[]
      try{
        await page.setViewportSize({width,height})
        page.on('console',m=>{if(['warning','error'].includes(m.type()))issues.push(m.text())})
        page.on('pageerror',e=>issues.push(e.message))
        page.on('request',r=>{if(!/^(file|data|about):/.test(r.url()))issues.push('외부 요청')})
        const core=await exercise(page,url)
        const cases=await edge(page,url,raw[4])
        if(issues.length)throw Error(issues.join('\n'))
        screens.push({width,checks:core.length+cases.length,issues})
      } finally{await page.close()}
    }
  }
  return {rules:report.length,screens}
}

// 빌드의 타입 검사와 별도로 node parol/tests/verify.mjs에서 규칙을 실행합니다.
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(`규칙 시험 통과 ${(await verify()).rules}건`)
}
