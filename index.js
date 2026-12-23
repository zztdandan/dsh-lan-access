import { createServer, Server } from 'node:http'
import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'
import z from '@deepseek-ai/schemastery'

export const name = 'dsh-lan-access'
export const inject = ['webServer', 'connection', 'settings']

export const Config = z.object({
  host: z.string().default('192.168.3.10').description('Specific home LAN IPv4; also add this IP to Connection trustedHosts.'),
  port: z.natural().min(1024).max(65535).default(6469).description('LAN TCP port. Saving restarts only this listener; update the firewall if needed.'),
}).volatile()

export function sameLan(ip, host) {
  return isIPv4(ip) && ip.startsWith(host.slice(0, host.lastIndexOf('.') + 1)) && !/\.(0|255)$/.test(ip)
}

export function accepts(req, authority) {
  const h = req.headers
  return h.host === authority && req.headersDistinct.host?.length === 1 &&
    /^\/(?![\/\\])/.test(req.url) && !req.url.includes('\\') &&
    (h.origin === undefined || h.origin === `http://${authority}`) &&
    h['sec-fetch-site'] !== 'cross-site' &&
    !Object.keys(h).some(k => k === 'forwarded' || k.startsWith('x-forwarded-'))
}

// Reuse the native request/upgrade handlers, not a forwarded loopback socket.
// Keep the real peer address, Host, Origin and authentication policy intact.
export function makeListener(native, host, port) {
  const authority = `${host}:${port}`
  const sockets = new Set()
  const server = createServer({headersTimeout: 15000}, (req, res) => {
    if (!accepts(req, authority) || !native.listening) {
      res.writeHead(403, {Connection:'close', 'Cache-Control':'no-store'}).end()
      return
    }
    if (!native.emit('request', req, res)) res.writeHead(503).end()
  })
  server.maxConnections = 128
  server.on('connection', socket => {
    if (socket.localAddress !== host || !sameLan(socket.remoteAddress, host)) return socket.destroy()
    sockets.add(socket)
    socket.once('close', () => sockets.delete(socket))
  })
  server.on('upgrade', (req, socket, head) => {
    if (!native.listening || !accepts(req, authority) || req.method !== 'GET' ||
        req.headers.upgrade?.toLowerCase() !== 'websocket' || !native.emit('upgrade', req, socket, head)) socket.destroy()
  })
  const stop = () => {
    server.close()
    for (const socket of sockets) socket.destroy()
  }
  return { server, stop }
}

export function apply(ctx, config) {
  ctx.effect(() => ctx.settings.configure({ auto: false }))
  const web = ctx.webServer
  // Internal compatibility boundary for DSH 0.3.0-rc.4. Never fall back to
  // an unauthenticated route or silently switch interfaces.
  const native = web.server
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(web.getOrigin()) || !(native instanceof Server) ||
      !native.listenerCount('request') || !native.listenerCount('upgrade')) {
    ctx.logger.warn('LAN disabled: unsupported listener or invalid configuration')
    return
  }
  ctx.effect(() => {
    let active
    let activeAddress
    let lastError
    function refresh() {
      const {host, port} = config.get()
      const address = `${host}:${port}`
      if (active && activeAddress !== address) { active.stop(); active = undefined }
      if (!isIPv4(host) || !host.startsWith('192.168.') || !sameLan(host, host) ||
          !Number.isInteger(port) || port < 1024 || port > 65535) {
        active?.stop(); active = undefined; return
      }
      const available = native.listening && Object.values(networkInterfaces()).flat().some(n =>
        n?.address === host && !n.internal && n.netmask === '255.255.255.0')
      if (!available) { active?.stop(); active = undefined; return }
      if (active) return
      const lan = active = makeListener(native, host, port)
      activeAddress = address
      lan.server.on('error', e => {
        lan.stop()
        if (active === lan) active = undefined
        if (lastError !== e.code) ctx.logger.warn(`LAN listener unavailable: ${e.code}`)
        lastError = e.code
      })
      lan.server.listen({host, port, exclusive:true}, () => { lastError = undefined })
    }
    const unsubscribe = ctx.on('app-boot/config-reload', refresh)
    const timer = setInterval(refresh, 15000).unref()
    const initial = setTimeout(refresh, 0).unref()
    return () => { clearTimeout(initial); clearInterval(timer); unsubscribe(); active?.stop(); active = undefined }
  })
}
