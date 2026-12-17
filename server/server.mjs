// 极简 Antigravity 聊天页：绕开官方 hub Web UI 的 React 报错。
// 只做两件事：列出已保存的会话；用 `antigravity -p --conversation <id> --output-format json` 发一句话。
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

const HERE = path.dirname(fileURLToPath(import.meta.url))
function findAgy() {
  if (process.env.ANTIGRAVITY_CLI) return process.env.ANTIGRAVITY_CLI
  const home = process.env.HOME || '/root'
  const candidates = [
    '/root/antigravity/cli/antigravity',
    path.join(home, '.local/bin/antigravity'),
    '/usr/local/bin/antigravity',
    '/usr/bin/antigravity',
  ]
  for (const c of candidates) { try { if (fs.existsSync(c)) return c } catch {} }
  return 'antigravity'
}
const AGY = findAgy()
const HOST = '127.0.0.1'
const PORT = Number(process.env.ANTIGRAVITY_CHAT_PORT || 4401)
const CWD = process.env.ANTIGRAVITY_CWD || '/sdcard/dsh'
const CONV_DIR = '/root/.gemini/antigravity-cli/conversations'
const MODELS = ['gemini-4-hydrogen-low', 'gemini-4-hydrogen-medium', 'gemini-4-hydrogen-high', 'gemini-4-hydrogen-xhigh']
// token 存盘：App 重启后链接不变
const TOKEN_FILE = path.join(HERE, 'token.txt')
let TOKEN
try {
  TOKEN = fs.readFileSync(TOKEN_FILE, 'utf8').trim()
} catch { /* 首次运行 */ }
if (!TOKEN) {
  TOKEN = randomBytes(8).toString('hex')
  try { fs.writeFileSync(TOKEN_FILE, TOKEN + '\n') } catch { /* 写不了下次换新的 */ }
}
const PAGE = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8')

function runAgy(args, timeoutMs) {
  return new Promise((resolve) => {
    try {
      execFile(AGY, args, { cwd: CWD, timeout: timeoutMs, killSignal: 'SIGKILL', maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
        resolve({ error, stdout: String(stdout || ''), stderr: String(stderr || '') })
      })
    } catch (error) {
      resolve({ error, stdout: '', stderr: '' })
    }
  })
}

function parseAgy(stdout) {
  const text = String(stdout || '').trim()
  if (!text) return null
  for (const c of [text, ...text.split('\n').reverse()]) {
    const s = c.trim()
    if (!s.startsWith('{')) continue
    try {
      const o = JSON.parse(s)
      if (o && typeof o === 'object' && typeof o.response === 'string') return o
    } catch { /* 继续找 */ }
  }
  return null
}

// ---- 读会话历史：会话存在 SQLite 里，文本在 protobuf 的固定字段上 ----
// 用户输入 = step_type 14 的 payload.19.2；助手回答 = step_type 15 的 payload.20.1
function protoFields(buf) {
  const out = []
  let i = 0
  while (i < buf.length) {
    let tag = 0, shift = 0, b
    do {
      if (i >= buf.length || shift > 63) return out
      b = buf[i++]
      tag |= (b & 0x7f) << shift
      shift += 7
    } while (b & 0x80)
    const field = tag >>> 3
    const wire = tag & 7
    if (wire === 0) {
      let v = 0n
      shift = 0
      do {
        if (i >= buf.length || shift > 70) return out
        b = buf[i++]
        v |= BigInt(b & 0x7f) << BigInt(shift)
        shift += 7
      } while (b & 0x80)
      out.push({ field, wire, value: v })
    } else if (wire === 1) {
      if (i + 8 > buf.length) return out
      i += 8
    } else if (wire === 2) {
      let len = 0
      shift = 0
      do {
        if (i >= buf.length || shift > 35) return out
        b = buf[i++]
        len |= (b & 0x7f) << shift
        shift += 7
      } while (b & 0x80)
      if (len < 0 || i + len > buf.length) return out
      out.push({ field, wire, bytes: buf.subarray(i, i + len) })
      i += len
    } else if (wire === 5) {
      if (i + 4 > buf.length) return out
      i += 4
    } else {
      return out
    }
  }
  return out
}

function protoString(buf, path) {
  let cur = buf
  for (const field of path) {
    const f = protoFields(cur).find((x) => x.field === field && x.wire === 2)
    if (!f) return ''
    cur = f.bytes
  }
  try { return Buffer.from(cur).toString('utf8') } catch { return '' }
}

function stepTime(payload) {
  try {
    const f5 = protoFields(payload).find((x) => x.field === 5 && x.wire === 2)
    if (!f5) return ''
    const f1 = protoFields(f5.bytes).find((x) => x.field === 1 && x.wire === 2)
    if (!f1) return ''
    const secs = protoFields(f1.bytes).find((x) => x.field === 1 && x.wire === 0)
    if (!secs) return ''
    const ms = Number(secs.value) * 1000
    return new Date(ms + 8 * 3600 * 1000).toISOString().replace('T', ' ').slice(5, 16)
  } catch { return '' }
}

function conversationHistory(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return { ok: false, error: 'bad conversation id' }
  const file = path.join(CONV_DIR, `${id}.db`)
  if (!fs.existsSync(file)) return { ok: false, error: 'conversation not found' }
  let db
  try {
    db = new DatabaseSync(file, { readOnly: true })
    const rows = db.prepare('select idx, step_type, step_payload from steps order by idx').all()
    const messages = []
    for (const row of rows) {
      if (!row.step_payload) continue
      if (row.step_type === 14) {
        const text = protoString(row.step_payload, [19, 2]).trim()
        if (text) messages.push({ role: 'user', text, time: stepTime(row.step_payload) })
      } else if (row.step_type === 15) {
        const text = protoString(row.step_payload, [20, 1]).trim()
        if (text) messages.push({ role: 'assistant', text, time: stepTime(row.step_payload) })
      }
    }
    return { ok: true, messages }
  } catch (e) {
    return { ok: false, error: String(e.message || e) }
  } finally {
    try { db?.close() } catch { /* ignore */ }
  }
}

function listConversations() {
  return new Promise((resolve) => {
    execFile(AGY, ['conversations', 'list'], { cwd: CWD, timeout: 20000 }, (error, stdout) => {
      const rows = []
      for (const line of String(stdout || '').split('\n')) {
        const m = line.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s+([0-9.]+)\s*(\S+)?\s+(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s+(\S+)\s+(.*)$/)
        if (m) rows.push({ id: m[1], size: `${m[2]} ${m[3] || ''}`.trim(), modified: `${m[4]} ${m[5]}`, status: m[6], title: m[7] })
      }
      resolve({ ok: !error, rows, error: error ? String(error) : '' })
    })
  })
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' })
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let n = 0
    const bufs = []
    req.on('data', (c) => {
      n += c.length
      if (n > limit) { reject(new Error('请求太大')); req.destroy(); return }
      bufs.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(bufs).toString('utf8')))
    req.on('error', reject)
  })
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`)
  if (url.searchParams.get('t') !== TOKEN) return send(res, 403, { error: 'bad token' })

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    return send(res, 200, PAGE, 'text/html; charset=utf-8')
  }
  if (req.method === 'GET' && url.pathname === '/api/conversations') {
    return send(res, 200, await listConversations())
  }
  if (req.method === 'GET' && url.pathname === '/api/history') {
    return send(res, 200, conversationHistory(url.searchParams.get('id') || ''))
  }
  if (req.method === 'POST' && url.pathname === '/api/ask') {
    let body
    try { body = JSON.parse(await readBody(req)) } catch (e) { return send(res, 400, { ok: false, error: String(e.message || e) }) }
    const prompt = String(body?.prompt || '').trim()
    if (!prompt) return send(res, 400, { ok: false, error: 'prompt 是空的' })
    const model = MODELS.includes(body?.model) ? body.model : MODELS[0]
    const cid = typeof body?.conversationId === 'string' ? body.conversationId.trim() : ''
    const MODES = ['auto', 'accept-edits', 'plan']
    const mode = MODES.includes(body?.mode) ? body.mode : ''
    const allowTools = body?.allowTools === true
    const argv = [...(cid ? ['--conversation', cid] : []), '-p', prompt, '--output-format', 'json', '--model', model, '--print-timeout', '300s']
    if (mode) argv.push('--mode', mode)
    if (allowTools) argv.push('--dangerously-skip-permissions')
    const started = Date.now()
    const r = await runAgy(argv, 330 * 1000)
    const secs = ((Date.now() - started) / 1000).toFixed(1)
    const parsed = parseAgy(r.stdout)
    if (parsed && parsed.status !== 'ERROR' && !parsed.error) {
      return send(res, 200, {
        ok: true, secs, model,
        conversationId: parsed.conversation_id || cid,
        response: parsed.response || '',
        resumed: Boolean(cid),
        mode: mode || '',
        allowTools,
        usage: parsed.usage || null,
      })
    }
    const why = parsed?.error || parsed?.response || r.stderr || r.stdout || (r.error ? String(r.error) : '没有可解析的返回')
    const killed = r.error?.killed ? '（超时/被终止）' : ''
    return send(res, 200, { ok: false, secs, error: String(why).slice(0, 2000) + killed })
  }
  send(res, 404, { error: 'not found' })
})

server.listen(PORT, HOST, () => {
  console.log(`http://${HOST}:${PORT}/?t=${TOKEN}`)
})
