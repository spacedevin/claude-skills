#!/usr/bin/env node
// Minimal Nihmbus action client. No dependencies (Node 18+).
//
//   NIHMBUS_API_KEY=nxs_live_... node nihmbus.mjs <action> [json | @file.json | -]
//   node nihmbus.mjs batch [json-array | @file.json | -]   # [{name, input, id?}], auto-chunked by 10
//   node nihmbus.mjs actions                               # print the help URL for the action reference
//
// Env: NIHMBUS_API_KEY (required), NIHMBUS_URL (default https://nihmbus.ai)
import fs from 'node:fs'

const BASE = (process.env.NIHMBUS_URL || 'https://nihmbus.ai').replace(/\/$/, '')
const KEY = process.env.NIHMBUS_API_KEY
const MAX_BATCH = 10

function die(msg, code = 1) {
  process.stderr.write(msg + '\n')
  process.exit(code)
}

function readArg(arg) {
  if (arg === undefined) return undefined
  if (arg === '-') return JSON.parse(fs.readFileSync(0, 'utf8'))
  if (arg.startsWith('@')) return JSON.parse(fs.readFileSync(arg.slice(1), 'utf8'))
  return JSON.parse(arg)
}

async function call(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = { raw: text.slice(0, 2000) } }
  if (!res.ok) {
    const err = new Error(`${path} -> HTTP ${res.status}`)
    err.status = res.status
    err.body = json
    throw err
  }
  return json
}

const [, , cmd, arg] = process.argv
if (!cmd || cmd === '-h' || cmd === '--help') {
  die('usage: nihmbus.mjs <action> [json|@file|-]\n       nihmbus.mjs batch [json-array|@file|-]', 0)
}
if (cmd === 'actions') {
  console.log(`${BASE}/help/reference`)
  process.exit(0)
}
if (!KEY) die('NIHMBUS_API_KEY is not set. Create a key in Nihmbus: account menu -> API keys & MCP.')
if (!/^[a-z_]+(\.[a-z_]+)+$|^post$|^batch$/.test(cmd)) die(`not an action name: ${cmd}`)

try {
  if (cmd === 'batch') {
    const items = readArg(arg) || []
    if (!Array.isArray(items)) die('batch expects a JSON array of {name, input, id?}')
    const results = []
    for (let i = 0; i < items.length; i += MAX_BATCH) {
      const chunk = items.slice(i, i + MAX_BATCH)
      const out = await call('/api/invoke/batch', { actions: chunk })
      results.push(...(out.results || []))
    }
    const failed = results.filter((r) => !r.ok)
    console.log(JSON.stringify({ ok: results.length - failed.length, failed: failed.length, results }, null, 2))
    process.exit(failed.length ? 2 : 0)
  } else {
    const out = await call(`/api/invoke/${cmd}`, readArg(arg))
    console.log(JSON.stringify(out, null, 2))
  }
} catch (e) {
  die(`${e.message}\n${JSON.stringify(e.body ?? {}, null, 2)}`, e.status === 401 || e.status === 403 ? 3 : 1)
}
