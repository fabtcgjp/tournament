import {execFileSync,spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const event=JSON.parse(readFileSync(0,'utf8'))
const git=(...args)=>execFileSync('git',args,{maxBuffer:32*1024*1024})
const digest=value=>createHash('sha256').update(value).digest('hex')
const file=join(git('rev-parse','--absolute-git-dir').toString().trim(),'verify-'+digest(String(event.session_id)))
function snapshot(){
  const hash=createHash('sha256')
  const paths=git('ls-files','--cached','--others','--exclude-standard','-z').toString().split('\0')
  for(const p of [...new Set(paths)].sort()){
    if(!/\.(md|[cm]?[jt]sx?|css|html|json|ya?ml|toml|php|sql|vue|svelte)$/i.test(p)||/(^|\/)(\.env|secrets?\.)/i.test(p))continue
    hash.update(p+'\0')
    try {
      const stat=lstatSync(p)
      if(stat.isFile())hash.update(digest(readFileSync(p)))
      else hash.update(String(stat.mtimeMs))
    } catch(e){if(e.code!=='ENOENT')throw e;hash.update('deleted')}
  }
  return hash.digest('hex')
}
import {lstatSync} from 'node:fs'
function run(){
  if(!event.session_id)return {systemMessage:'検証用のセッションIDがありません。手動で検証してください。'}
  if(event.hook_event_name==='UserPromptSubmit'){
    writeFileSync(file,JSON.stringify({before:snapshot(),tries:0}),{mode:0o600})
    return {}
  }
  if(event.hook_event_name!=='Stop'||!existsSync(file))return {}
  const state=JSON.parse(readFileSync(file,'utf8'))
  if(state.before===snapshot()){rmSync(file);return {}}
  const result=spawnSync(process.execPath,['scripts/check.mjs'],{timeout:180000,stdio:'ignore'})
  if(result.status===0){rmSync(file);return {}}
  if(++state.tries>3){
    rmSync(file)
    return {systemMessage:'未合格。自動再試行を終了しました。node scripts/check.mjs の失敗を確認してください。'}
  }
  writeFileSync(file,JSON.stringify(state))
  return {decision:'block',reason:'必須検証が失敗または時間切れです。node scripts/check.mjs で原因を確認し、依頼範囲で修正・再検証してください。検査を弱めず、解決できなければ未合格と原因を報告してください。再試行 '+state.tries+'/3'}
}
try{console.log(JSON.stringify(run()))}catch{console.log(JSON.stringify({systemMessage:'自動検証を実行できませんでした。手動で node scripts/check.mjs を確認してください。'}))}
