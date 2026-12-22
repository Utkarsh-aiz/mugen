import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(__dirname, 'dist')
const dataDir = path.join(__dirname, '.sync-store')
const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '0.0.0.0'

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
}

function getLanUrls() {
  const urls = []
  const nets = os.networkInterfaces()
  const ignoredIface = /^(docker|virbr|br-|veth|waydroid|tun|tap|lo)/i
  for (const [ifaceName, entries] of Object.entries(nets)) {
    if (ignoredIface.test(ifaceName)) continue
    for (const net of entries || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`)
      }
    }
  }
  return urls
}

function sanitizeKey(rawKey) {
  return String(rawKey || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64)
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Sync-Pin')
}

const server = http.createServer((req, res) => {
  setCors(res)
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`)

  if (reqUrl.pathname === '/api/ping' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(
      JSON.stringify({
        ok: true,
        app: 'mugen',
        name: 'MUGEN',
        port,
        lanUrls: getLanUrls(),
      }),
    )
    return
  }

  if (reqUrl.pathname === '/api/network-info' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ port, lanUrls: getLanUrls() }))
    return
  }

  if (reqUrl.pathname === '/api/lan-sync' || reqUrl.pathname === '/api/sync') {
    const key = sanitizeKey(reqUrl.searchParams.get('key'))
    if (!key) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Missing sync pairing key' }))
      return
    }
    const providedPin = String(
      req.headers['x-sync-pin'] || reqUrl.searchParams.get('pin') || '',
    ).trim()
    const syncFile = path.join(dataDir, `${key}.json`)

    if (req.method === 'GET') {
      if (!fs.existsSync(syncFile)) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ bundle: null }))
        return
      }
      const raw = JSON.parse(fs.readFileSync(syncFile, 'utf8'))
      // Support both legacy bundle files and { pin, bundle } envelopes
      const isEnvelope =
        raw && typeof raw === 'object' && 'bundle' in raw && !('months' in raw)
      const savedPin = isEnvelope ? String(raw.pin || '') : ''
      if (savedPin && savedPin !== providedPin) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            error: 'Sync room is PIN-protected. Enter the matching PIN.',
          }),
        )
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ bundle: isEnvelope ? raw.bundle : raw }))
      return
    }

    if (req.method === 'POST') {
      const chunks = []
      req.on('data', (chunk) => chunks.push(chunk))
      req.on('end', () => {
        try {
          const bodyStr = Buffer.concat(chunks).toString('utf8')
          const parsed = JSON.parse(bodyStr)
          if (fs.existsSync(syncFile)) {
            const existingRaw = JSON.parse(fs.readFileSync(syncFile, 'utf8'))
            const isEnv =
              existingRaw &&
              typeof existingRaw === 'object' &&
              'bundle' in existingRaw &&
              !('months' in existingRaw)
            const savedPin = isEnv ? String(existingRaw.pin || '') : ''
            if (savedPin && savedPin !== providedPin) {
              res.writeHead(403, { 'Content-Type': 'application/json' })
              res.end(
                JSON.stringify({
                  error: 'Sync room is PIN-protected. Enter the matching PIN.',
                }),
              )
              return
            }
          }
          const toStore = providedPin
            ? { pin: providedPin, bundle: parsed }
            : parsed
          fs.writeFileSync(syncFile, JSON.stringify(toStore))
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true }))
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Invalid JSON payload' }))
        }
      })
      return
    }
  }

  let pathname = decodeURIComponent(reqUrl.pathname)
  if (pathname === '/') pathname = '/index.html'

  const safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '')
  let filePath = path.join(distDir, safePath)

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html')
  }

  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' })
      res.end('Internal server error')
      return
    }
    res.writeHead(200, { 'Content-Type': contentType })
    res.end(content)
  })
})

server.listen(port, host, () => {
  console.log(`MUGEN app server listening at http://${host}:${port}/`)
})
