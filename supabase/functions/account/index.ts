// 달콩이 계정 도우미 (Supabase Edge Function, Deno)
// 앱이 { action, ... } 를 보내면:
//  - recovery-status  (로그인 필요)           복구 코드가 있는지
//  - make-recovery    (로그인 + 지금 비밀번호) 복구 코드를 새로 만들어 한 번만 돌려준다 (옛 코드는 못 쓰게 됨)
//  - change-password  (로그인 + 지금 비밀번호) 비밀번호 바꾸기
//  - reset-password   (로그인 없이: 아이디 + 복구 코드) 비밀번호 다시 정하기. 쓴 코드는 버리고 새 코드를 돌려준다
//  - delete-account   (로그인 + 지금 비밀번호) 아이디와 창고 기록, 알림 주소, 복구 코드를 모두 지운다
// 복구 코드는 창고에 "바꾼 모양(해시)"으로만 저장한다. 5번 틀리면 1시간 잠근다.

const SB_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const PEPPER = Deno.env.get('RECOVERY_PEPPER') ?? ''
const EMAIL_DOMAIN = 'users.nihongo.dalkong.app'
const MAX_FAILS = 5
const LOCK_MS = 60 * 60 * 1000

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// 새 모양 열쇠(sb_secret_…)는 apikey 칸에만, 옛 모양(JWT)은 Authorization 칸에도 넣는다
const serverHeaders: Record<string, string> = SERVICE.startsWith('eyJ')
  ? { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }
  : { apikey: SERVICE }

class Fail extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
  }
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  return await fetch(`${SB_URL}${path}`, {
    ...init,
    headers: { ...serverHeaders, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
}

async function db(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await api(`/rest/v1/${path}`, init)
  if (!res.ok) throw new Error(`db ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res
}

const ID_RULE = /^[a-z0-9_]{4,20}$/
const CODE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ' // 헷갈리는 0 O 1 I L 은 뺐다

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  const raw = [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('')
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`
}
const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')

async function hashCode(userId: string, code: string): Promise<string> {
  const data = new TextEncoder().encode(`${PEPPER}:${userId}:${cleanCode(code)}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 로그인 표(토큰)로 누구인지 확인 */
async function whoIs(req: Request): Promise<{ id: string; loginId: string }> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) throw new Fail(401, 'auth', '로그인이 필요해요.')
  const res = await fetch(`${SB_URL}/auth/v1/user`, { headers: { ...serverHeaders, Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Fail(401, 'auth', '로그인이 끝났어요. 다시 로그인해 주세요.')
  const user = (await res.json()) as { id: string; email?: string }
  return { id: user.id, loginId: (user.email ?? '').split('@')[0] }
}

/** 지금 비밀번호가 맞는지 확인 */
async function checkPassword(loginId: string, password: unknown) {
  if (typeof password !== 'string' || password === '') throw new Fail(400, 'wrong-password', '지금 비밀번호를 써 주세요.')
  const res = await api('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email: `${loginId}@${EMAIL_DOMAIN}`, password }),
  })
  if (res.status === 400 || res.status === 401) throw new Fail(400, 'wrong-password', '지금 비밀번호가 맞지 않아요.')
  if (!res.ok) throw new Error(`token ${res.status}`)
}

function checkNewPassword(pw: unknown): string {
  if (typeof pw !== 'string' || pw.length < 8) throw new Fail(400, 'weak-password', '새 비밀번호는 8자 이상으로 써 주세요.')
  if (pw.length > 72) throw new Fail(400, 'weak-password', '새 비밀번호는 72자 이하로 써 주세요.')
  return pw
}

async function setPassword(userId: string, password: string) {
  const res = await api(`/auth/v1/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify({ password }) })
  if (!res.ok) throw new Error(`admin update ${res.status} ${(await res.text()).slice(0, 200)}`)
}

/** 새 복구 코드를 만들어 저장하고, 코드를 돌려준다 (옛 코드는 바로 못 쓰게 된다) */
async function storeNewCode(userId: string, loginId: string): Promise<string> {
  const code = newCode()
  await db('recovery_codes?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      user_id: userId,
      login_id: loginId,
      code_hash: await hashCode(userId, code),
      created_at: new Date().toISOString(),
      fails: 0,
      locked_until: null,
    }),
  })
  return code
}

type Row = { user_id: string; login_id: string; code_hash: string; created_at: string; fails: number; locked_until: string | null }

async function recoveryRow(filter: string): Promise<Row | null> {
  const rows = (await (await db(`recovery_codes?${filter}&select=*`)).json()) as Row[]
  return rows[0] ?? null
}

async function handle(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const action = String(body.action ?? '')

  if (action === 'reset-password') {
    const loginId = String(body.loginId ?? '').trim().toLowerCase()
    const code = String(body.code ?? '')
    const password = checkNewPassword(body.newPassword)
    const wrong = new Fail(400, 'wrong-code', '아이디나 복구 코드가 맞지 않아요.')
    if (!ID_RULE.test(loginId) || cleanCode(code).length !== 12) throw wrong
    const row = await recoveryRow(`login_id=eq.${loginId}`)
    if (!row) throw wrong
    if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
      throw new Fail(429, 'locked', '여러 번 틀려서 1시간 동안 잠겼어요. 나중에 다시 해 주세요.')
    }
    if ((await hashCode(row.user_id, code)) !== row.code_hash) {
      const fails = row.fails + 1
      await db(`recovery_codes?user_id=eq.${row.user_id}`, {
        method: 'PATCH',
        body: JSON.stringify(
          fails >= MAX_FAILS ? { fails: 0, locked_until: new Date(Date.now() + LOCK_MS).toISOString() } : { fails },
        ),
      })
      throw fails >= MAX_FAILS ? new Fail(429, 'locked', '여러 번 틀려서 1시간 동안 잠겼어요. 나중에 다시 해 주세요.') : wrong
    }
    await setPassword(row.user_id, password)
    const next = await storeNewCode(row.user_id, row.login_id)
    return json(200, { ok: true, code: next })
  }

  const me = await whoIs(req)
  if (action === 'recovery-status') {
    const row = await recoveryRow(`user_id=eq.${me.id}`)
    return json(200, { has: !!row, createdAt: row?.created_at ?? null })
  }
  if (action === 'make-recovery') {
    await checkPassword(me.loginId, body.password)
    return json(200, { code: await storeNewCode(me.id, me.loginId) })
  }
  if (action === 'change-password') {
    await checkPassword(me.loginId, body.password)
    await setPassword(me.id, checkNewPassword(body.newPassword))
    return json(200, { ok: true })
  }
  if (action === 'delete-account') {
    await checkPassword(me.loginId, body.password)
    // 기록(saves)과 복구 코드는 아이디를 지우면 함께 지워진다(on delete cascade). 알림 주소는 먼저 지운다.
    await db(`push_subs?user_id=eq.${me.id}`, { method: 'DELETE' })
    const res = await api(`/auth/v1/admin/users/${me.id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error(`admin delete ${res.status} ${(await res.text()).slice(0, 200)}`)
    return json(200, { ok: true })
  }
  throw new Fail(400, 'bad-action', '알 수 없는 요청이에요.')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json(405, { error: 'POST only' })
  try {
    return await handle(req)
  } catch (e) {
    if (e instanceof Fail) return json(e.status, { code: e.code, message: e.message })
    console.error('account error', (e as Error).message)
    return json(500, { code: 'server', message: '창고에서 문제가 생겼어요. 잠시 뒤 다시 해 주세요.' })
  }
})
