// Antigravity 页面插件（宿主侧）：DSH 起来时顺手把本地服务拉起来。
// 服务已经在监听就不重复起。
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn, spawnSync } from 'node:child_process'

export const name = 'antigravity-page'
export const inject = []

const PORT = Number(process.env.ANTIGRAVITY_CHAT_PORT || 4401)
const DIR = process.env.ANTIGRAVITY_PAGE_HOME || path.join(os.homedir(), 'antigravity-chat')
const LOG = process.env.ANTIGRAVITY_PAGE_LOG || '/tmp/agy-chat.log'

function ensureServer() {
  try {
    const ok = spawnSync('/bin/bash', ['-c', `(echo > /dev/tcp/127.0.0.1/${PORT}) 2>/dev/null`])
    if (ok.status === 0) return
    const script = path.join(DIR, 'start.sh')
    if (!fs.existsSync(script)) return
    const fd = fs.openSync(LOG, 'a')
    const child = spawn('/bin/bash', [script], { cwd: DIR, detached: true, stdio: ['ignore', fd, fd] })
    child.unref()
    fs.closeSync(fd)
  } catch { /* 起不来不影响 DSH */ }
}

export function apply() {
  ensureServer()
}
