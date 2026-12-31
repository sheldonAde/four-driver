// Run via npm run package:win on Windows. Each invocation builds a new
// folder, leaving previous exports and the running service untouched.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform!=='win32'||process.arch!=='x64') {
  throw Error('请在 Windows x64 上用 x64 版 Node.js 打包。')
}
if (!process.env.npm_execpath) throw Error('请执行 npm run package:win')
const base=dirname(dirname(fileURLToPath(import.meta.url)))
const node=process.env.npm_node_execpath||process.execPath
const runtime=execFileSync(node,['-p','JSON.stringify({version:process.version,arch:process.arch})'],{windowsHide:true})
const {version,arch}=JSON.parse(runtime)
if(arch!=='x64')throw Error('运行版需要 x64 版 Node.js')
const license=join(dirname(node),'LICENSE')
if (!existsSync(license)) throw Error('请使用安装目录内带 LICENSE 的 Node.js 发行版。')
execFileSync(node,[process.env.npm_execpath,'run','build'],{
  cwd:base,windowsHide:true,stdio:'inherit'
})
const release=join(base,'release')
mkdirSync(release,{recursive:true})
const target=mkdtempSync(join(release,'win-'))
const folder=join(target,'four-driver')
const zip=join(target,'four-driver-win-x64.zip')
mkdirSync(join(folder,'.runtime'),{recursive:true})
mkdirSync(join(folder,'scripts'))
for(const path of ['dist','package.json','package-lock.json','scripts/local.mjs','start.cmd','stop.cmd','启动游戏.cmd','停止游戏.cmd']){
  cpSync(join(base,path),join(folder,path),{recursive:true})
}
cpSync(join(base,'docs','操作说明.md'),join(folder,'操作说明.md'))
cpSync(node,join(folder,'.runtime','node.exe'))
cpSync(license,join(folder,'.runtime','LICENSE'))
const welcome=[
  '四个人凑不出一本驾照    榕湾驾校 · Windows x64',
  '',
  '把整个压缩包解压到可写目录，双击「启动游戏.cmd」。',
  '进入单人试驾，左键按右侧面板的点火开关。数字 1 到 4 换手脚，Z 慢速，X 全松开。',
  '四人房需要四个独立的本机浏览器连接。操作说明见同目录的「操作说明.md」。',
  '结束时双击「停止游戏.cmd」。无需安装 Node.js 或 Blender。',
  '',
  '单人试驾    http://127.0.0.1:4173/solo',
  '四人房间    http://127.0.0.1:4173/room/RW0426',
  '',
  '本包仅包含运行版。请在源码仓库开发、编辑模型或运行测试。',
  'Node.js '+version+' 的许可文件在 .runtime 目录，生产依赖随 node_modules 保留。'
].join('\r\n')
writeFileSync(join(folder,'先读我.txt'),'\ufeff'+welcome+'\r\n','utf8')
execFileSync(node,[process.env.npm_execpath,'ci','--omit=dev','--no-audit','--no-fund'],{
  cwd:folder,windowsHide:true,stdio:'inherit'
})
// Include dot-directories and use UTF-8 names for Chinese launchers.
const pack=[
  "$ErrorActionPreference='Stop'",
  "[AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash',$false)",
  'Add-Type -AssemblyName System.IO.Compression.FileSystem',
  '[IO.Compression.ZipFile]::CreateFromDirectory($env:FOUR_STAGE, $env:FOUR_ARCHIVE, [IO.Compression.CompressionLevel]::Optimal, $true, [Text.Encoding]::UTF8)'
].join('\n')
execFileSync('powershell.exe',['-NonInteractive','-NoProfile','-Command',pack],{
  windowsHide:true,stdio:'inherit',env:{...process.env,FOUR_STAGE:folder,FOUR_ARCHIVE:zip}
})
console.log('Windows x64',zip)
