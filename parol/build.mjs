// JavaScript 모듈 API로 실행합니다. 서버나 외부 전송 없이 이 디렉터리의 HTML만 만듭니다.
import fs from 'node:fs/promises'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
export async function build(root=path.dirname(fileURLToPath(import.meta.url))) {
  const ts=createRequire(path.join(root,'../package.json'))('typescript')
  const source=rel=>fs.readFile(path.resolve(root,rel),'utf8')
  const files=['src/lib/data.ts','src/lib/rules.ts','src/app.ts']
  const options={target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None,strict:true,noEmit:true,types:[],skipLibCheck:true}
  const program=ts.createProgram([...files,'tests/rules.test.ts'].map(f=>path.resolve(root,f)),options)
  const errors=ts.getPreEmitDiagnostics(program)
  if(errors.length)throw Error(errors.map(e=>[path.basename(e.file?.fileName||''),e.file?.getLineAndCharacterOfPosition(e.start||0).line+1,ts.flattenDiagnosticMessageText(e.messageText,' ')].join(' ')).join('\n'))
  const joined=(await Promise.all(files.map(source))).join('\n')
  const javascript=ts.transpileModule(joined,{compilerOptions:{...options,noEmit:false,removeComments:true}}).outputText
  const icon=await source('assets/Farol_A.svg')
  const logo=icon.replace(/<defs>[\s\S]*?<\/defs>/,'').replace(/<ellipse[^>]*>/,'').replace(/<path fill="#121E35"[^>]*>/,'').replace('0 0 1024 1024','190 180 626 706').replace('width="1024" height="1024"','width="30" height="34" aria-hidden="true"')
  const data=await Promise.all(['20261126','20261127','20261129','20261130','20261203'].map(d=>source('../data/realtime/log_'+d+'.csv')))
  const tokens={SVG:await source('src/night.svg'),CSS:await source('src/style.css'),CODE:javascript,DATA:JSON.stringify(data).replace(/</g,'\\u003c'),LAMP:logo,FAV:Buffer.from(icon).toString('base64')}
  const html=(await source('src/index.html')).replace(/@@([A-Z]+)@@/g,(_,key)=>tokens[key])
  if(html.includes('@@')||html.includes('</script><script src')) throw Error('잘못된 삽입')
  await fs.writeFile(path.join(root,'parol.html'),html)
  return Buffer.byteLength(html)
}
