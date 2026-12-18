// parol/parol.html을 site/index.html로 내보냅니다. Vercel의 outputDirectory가 site입니다.
import fs from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {build} from '../parol/build.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const bytes=await build(path.join(root,'parol'))
await fs.rm(path.join(root,'site'),{recursive:true,force:true})
await fs.mkdir(path.join(root,'site'))
await fs.copyFile(path.join(root,'parol/parol.html'),path.join(root,'site/index.html'))
console.log('site/index.html',bytes,'bytes')
