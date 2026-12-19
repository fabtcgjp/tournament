import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const hooks=JSON.parse(read('.codex/hooks.json')).hooks
for(const event of ['UserPromptSubmit','Stop'])assert.ok(hooks[event]?.[0]?.hooks?.[0]?.command.includes('verify-hook.mjs'),event)
assert.equal(spawnSync(process.execPath,['--check','scripts/verify-hook.mjs']).status,0,'hook syntax')
const spec=read('docs/requirements.md')
for(const title of ['境界','利用者','大会方式','開催途中の変更','外部連携','共通の品質要件']){
  const part=spec.split('## '+title+'\n')[1]?.split('\n## ')[0]
  assert.ok(part?.trim(),title)
}
for(const path of ['docs/requirements.md','docs/verification.md']){
  assert.ok(read('README.md').includes('('+path+')')&&read(path).trim(),path)
}
assert.ok(spec.includes('site8は変更しない'),'site8 boundary needs review')
console.log('Design documentation checks passed. Application behavior is untested.')
