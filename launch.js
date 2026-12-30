import { spawn } from 'node:child_process'
import { once } from 'node:events'
import server from './server.js'

const port = Number(process.env.PORT ?? 4317)
try {
  if (!server.listening) await once(server, 'listening')
  console.log(
    'Keep this window open while using One Ward One Bin. Press Ctrl+C to stop.',
  )
} catch (error) {
  if (error.code !== 'EADDRINUSE') throw error
  const response = await fetch('http://127.0.0.1:' + port + '/', {
    signal: AbortSignal.timeout(2500),
  })
  if (!(await response.text()).includes('<title>One Ward One Bin')) throw error
  console.log('Opening the existing community server.')
}
if (process.platform === 'win32') {
  const browser = spawn('explorer.exe', ['http://127.0.0.1:' + port + '/'], {
    stdio: 'ignore',
    detached: true,
  })
  browser.unref()
}
