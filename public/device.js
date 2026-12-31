export async function pushControl(client, on, quiet = false) {
  if (
    !('serviceWorker' in navigator) ||
    !window.PushManager ||
    !window.Notification
  ) {
    if (quiet) return
    throw Error(
      'This browser does not support device alerts here. Try the installed app or open Alerts.',
    )
  }
  if (on && (await Notification.requestPermission()) !== 'granted')
    throw Error(
      'Notifications are off in browser settings. You can still use Alerts.',
    )
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration?.active) {
    if (quiet) return
    throw Error('Wait for the app to finish installing, then reload this page.')
  }
  const invoke = async (body) => {
    const { data, error } = await client.functions.invoke('ward-push', { body })
    if (error)
      throw Error(
        'Could not update device alerts. Check your connection or sign in again.',
      )
    return data
  }
  const manager = registration.pushManager
  let sub = await manager.getSubscription()
  if (!on) {
    if (!sub) return
    const subscription = sub.toJSON()
    if (!(await sub.unsubscribe()))
      throw Error('Check your browser notification settings.')
    await invoke({ op: 'off', subscription })
    return
  }
  let created = false
  if (!sub) {
    const { key } = await invoke({ op: 'key' })
    const raw = atob(key.replaceAll('-', '+').replaceAll('_', '/'))
    sub = await manager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)),
    })
    created = true
  }
  try {
    await invoke({ op: 'on', subscription: sub.toJSON() })
  } catch (e) {
    if (created) await sub.unsubscribe().catch(() => {})
    throw e
  }
}

export function possibleDuplicate(posts, message) {
  const extract = (s) => s.match(/\n📍 (\d{1,2}\.\d{5},\d{1,2}\.\d{5})$/u)?.[1]
  const normalize = (s) =>
    s
      .split('\n📍 ')[0]
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
  const text = normalize(message),
    pin = extract(message)
  return posts.find(
    (p) =>
      !p.hidden &&
      p.kind === 'Issue' &&
      ['Reported', 'Assigned'].includes(p.stage) &&
      ((pin && pin === extract(p.message)) ||
        (text &&
          normalize(p.message) === text &&
          !(pin && extract(p.message)))),
  )
}
