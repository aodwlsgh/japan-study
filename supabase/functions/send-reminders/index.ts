// 달콩이 공부 알림 보내기 (Supabase Edge Function, Deno)
// 두 가지로 불린다
//  1) 매시 정각 창고 시계(pg_cron)가 x-cron-secret 을 들고 부른다
//     → 지금 한국 시각이 알림 시간인 폰 중, 오늘(새벽 4시 기준) 공부를 안 한 사람에게만 보낸다. 하루 한 번.
//  2) 앱의 "테스트 알림 보내기" 버튼이 로그인 표(토큰)를 들고 부른다 → 그 사람 폰에만 바로 보낸다.
import webpush from 'npm:web-push@3.6.7'

const SB_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? ''
const APP_URL = 'https://aodwlsgh.github.io/japan-study/'
let vapidReady = false
function ensureVapid() {
  if (vapidReady) return
  webpush.setVapidDetails(APP_URL, Deno.env.get('VAPID_PUBLIC') ?? '', Deno.env.get('VAPID_PRIVATE') ?? '')
  vapidReady = true
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string; notify_hour: number; last_sent_day: string | null }

/** 한국 시각 기준: 지금 몇 시인지, 오늘(새벽 4시 기준) 날짜 이름표 */
export function koreaNow(ms: number): { hour: number; today: string } {
  const kst = new Date(ms + 9 * 3600_000)
  const shifted = new Date(kst.getTime() - 4 * 3600_000)
  const today = shifted.toISOString().slice(0, 10)
  return { hour: kst.getUTCHours(), today }
}

// 새 모양 열쇠(sb_secret_…)는 apikey 칸에만, 옛 모양(JWT)은 Authorization 칸에도 넣는다
const serverHeaders: Record<string, string> = SERVICE.startsWith('eyJ')
  ? { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }
  : { apikey: SERVICE }

async function db(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...serverHeaders, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
  if (!res.ok) throw new Error(`db ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res
}

function message(streak: number): { title: string; body: string; url: string } {
  return {
    title: '달콩이 일본어 코치',
    body:
      streak > 0
        ? `연속 ${streak}일 기록이 기다려요! 오늘 10분만 같이 공부해요 🦦`
        : '오늘 공부를 아직 안 했어요. 10분만 같이 해요 🦦',
    url: APP_URL,
  }
}

async function send(sub: Sub, payload: object): Promise<'sent' | 'gone' | 'failed'> {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), {
      TTL: 3600,
      urgency: 'normal',
    })
    return 'sent'
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode
    if (code === 404 || code === 410) {
      // 앱을 지웠거나 알림을 끈 폰: 주소를 지운다
      await db(`push_subs?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE' })
      return 'gone'
    }
    console.error('push failed', code, (e as Error).message)
    return 'failed'
  }
}

async function cronRun(): Promise<Response> {
  const { hour, today } = koreaNow(Date.now())
  const subsRes = await db(`push_subs?select=*&notify_hour=eq.${hour}&or=(last_sent_day.is.null,last_sent_day.neq.${today})`)
  const subs = (await subsRes.json()) as Sub[]
  if (subs.length === 0) return json(200, { hour, today, due: 0 })
  const ids = [...new Set(subs.map((s) => s.user_id))]
  const savesRes = await db(`saves?select=user_id,streak:data->streak&user_id=in.(${ids.join(',')})`)
  const saves = (await savesRes.json()) as { user_id: string; streak: { count?: number; lastDay?: string | null } | null }[]
  const byUser = new Map(saves.map((s) => [s.user_id, s.streak]))
  const result = { hour, today, due: subs.length, sent: 0, skipped: 0, gone: 0, failed: 0 }
  for (const sub of subs) {
    const streak = byUser.get(sub.user_id)
    if (streak?.lastDay === today) {
      result.skipped++ // 오늘 이미 공부함
    } else {
      const r = await send(sub, message(streak?.count ?? 0))
      result[r === 'sent' ? 'sent' : r === 'gone' ? 'gone' : 'failed']++
      if (r === 'gone') continue
    }
    await db(`push_subs?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, {
      method: 'PATCH',
      body: JSON.stringify({ last_sent_day: today }),
    })
  }
  return json(200, result)
}

async function testRun(req: Request): Promise<Response> {
  const auth = req.headers.get('authorization') ?? ''
  const userRes = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SERVICE, Authorization: auth } })
  if (!userRes.ok) return json(401, { error: 'login' })
  const user = (await userRes.json()) as { id: string }
  const subs = (await (await db(`push_subs?select=*&user_id=eq.${user.id}`)).json()) as Sub[]
  let sent = 0
  for (const sub of subs) {
    if ((await send(sub, { title: '달콩이 일본어 코치', body: '알림이 잘 와요! 이 시간에 공부를 안 했으면 알려 줄게요 🦦', url: APP_URL })) === 'sent') sent++
  }
  return json(200, { subs: subs.length, sent })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return json(405, { error: 'method' })
  try {
    if (!SB_URL || !SERVICE) return json(500, { error: 'server-config' })
    ensureVapid()
    if (CRON_SECRET && req.headers.get('x-cron-secret') === CRON_SECRET) return await cronRun()
    return await testRun(req)
  } catch (e) {
    console.error(e)
    return json(500, { error: (e as Error).message })
  }
})
