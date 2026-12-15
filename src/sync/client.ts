// 창고(Supabase)와 이야기하는 작은 도구. 큰 라이브러리 없이 fetch만 쓴다.
// - 로그인: 아이디 + 비밀번호 (아이디 → 가짜 메일 주소)
// - 기록: saves 표에서 내 줄 하나 (data = 일기장 전체, rev = 바뀐 횟수)
import type { SaveData } from '../storage/save.ts'
import type { LeagueRow } from '../game/league.ts'

export type Session = {
  accessToken: string
  refreshToken: string
  /** 만료 시각 (초 단위 유닉스 시간) */
  expiresAt: number
  userId: string
  loginId: string
}

export type RemoteSave = { data: SaveData; rev: number; updatedAt: string }

export type ClientOptions = {
  url: string
  key: string
  emailDomain: string
  fetch?: typeof fetch
  now?: () => number
}

/** 사용자에게 보여 줄 수 있는 에러 (message는 한국어) */
export class SyncError extends Error {
  code: 'id-taken' | 'wrong-login' | 'weak-password' | 'bad-id' | 'network' | 'conflict' | 'auth' | 'server'
  constructor(code: SyncError['code'], message: string) {
    super(message)
    this.code = code
  }
}

export const ID_RULE = /^[a-z0-9_]{4,20}$/

export function normalizeId(id: string): string {
  return id.trim().toLowerCase()
}

export function createClient(opts: ClientOptions) {
  const f = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
  const now = opts.now ?? (() => Date.now())
  const base = opts.url.replace(/\/$/, '')

  async function call(path: string, init: RequestInit & { token?: string } = {}): Promise<Response> {
    const headers: Record<string, string> = {
      apikey: opts.key,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    }
    if (init.token) headers.Authorization = `Bearer ${init.token}`
    try {
      return await f(base + path, { ...init, headers })
    } catch {
      throw new SyncError('network', '인터넷에 연결하지 못했어요. 연결을 확인하고 다시 해 주세요.')
    }
  }

  async function readJson(res: Response): Promise<Record<string, unknown>> {
    try {
      return (await res.json()) as Record<string, unknown>
    } catch {
      return {}
    }
  }

  function toSession(body: Record<string, unknown>, loginId: string): Session {
    const user = body.user as { id?: string } | undefined
    const expiresIn = Number(body.expires_in ?? 3600)
    if (typeof body.access_token !== 'string' || typeof body.refresh_token !== 'string' || !user?.id) {
      throw new SyncError('auth', '로그인 정보를 받지 못했어요. 잠시 뒤 다시 해 주세요.')
    }
    return {
      accessToken: body.access_token,
      refreshToken: body.refresh_token,
      expiresAt: Number(body.expires_at ?? Math.floor(now() / 1000) + expiresIn),
      userId: user.id,
      loginId,
    }
  }

  function checkCredentials(id: string, password: string): string {
    const loginId = normalizeId(id)
    if (!ID_RULE.test(loginId)) {
      throw new SyncError('bad-id', '아이디는 영어 소문자, 숫자, _ 로 4~20자로 써 주세요.')
    }
    if (password.length < 8) throw new SyncError('weak-password', '비밀번호는 8자 이상으로 써 주세요.')
    return loginId
  }

  const email = (loginId: string) => `${loginId}@${opts.emailDomain}`

  async function signUp(id: string, password: string): Promise<Session> {
    const loginId = checkCredentials(id, password)
    const res = await call('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({ email: email(loginId), password }),
    })
    const body = await readJson(res)
    const code = String(body.error_code ?? body.code ?? '')
    if (res.status === 422 && /exist|registered/i.test(code + String(body.msg ?? ''))) {
      throw new SyncError('id-taken', '이미 있는 아이디예요. 다른 아이디를 써 주세요.')
    }
    if (code === 'weak_password') throw new SyncError('weak-password', '비밀번호가 너무 쉬워요. 더 길게 써 주세요.')
    if (!res.ok) throw new SyncError('server', `가입하지 못했어요. (${res.status} ${code})`)
    // 메일 확인을 끈 창고에서는 바로 로그인 정보가 온다
    if (typeof body.access_token === 'string') return toSession(body, loginId)
    return signIn(loginId, password)
  }

  async function signIn(id: string, password: string): Promise<Session> {
    const loginId = normalizeId(id)
    const res = await call('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email: email(loginId), password }),
    })
    const body = await readJson(res)
    if (res.status === 400 || res.status === 401) {
      throw new SyncError('wrong-login', '아이디나 비밀번호가 맞지 않아요.')
    }
    if (!res.ok) throw new SyncError('server', `로그인하지 못했어요. (${res.status})`)
    return toSession(body, loginId)
  }

  async function refresh(session: Session): Promise<Session> {
    const res = await call('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    })
    const body = await readJson(res)
    if (res.status === 400 || res.status === 401) {
      throw new SyncError('auth', '로그인이 끝났어요. 다시 로그인해 주세요.')
    }
    if (!res.ok) throw new SyncError('server', `로그인을 이어 가지 못했어요. (${res.status})`)
    return toSession(body, session.loginId)
  }

  /** 곧 만료되면 새로 받아 온다 */
  async function fresh(session: Session): Promise<Session> {
    return session.expiresAt - 60 > now() / 1000 ? session : refresh(session)
  }

  async function signOut(session: Session): Promise<void> {
    try {
      await call('/auth/v1/logout', { method: 'POST', token: session.accessToken })
    } catch {
      // 인터넷이 없어도 이 폰에서는 로그아웃한다
    }
  }

  function toRemote(row: Record<string, unknown> | undefined): RemoteSave | null {
    if (!row) return null
    return { data: row.data as SaveData, rev: Number(row.rev), updatedAt: String(row.updated_at) }
  }

  async function getSave(session: Session): Promise<RemoteSave | null> {
    const res = await call(`/rest/v1/saves?select=data,rev,updated_at&user_id=eq.${session.userId}`, {
      token: session.accessToken,
    })
    if (res.status === 401) throw new SyncError('auth', '로그인이 끝났어요. 다시 로그인해 주세요.')
    if (!res.ok) throw new SyncError('server', `창고에서 기록을 읽지 못했어요. (${res.status})`)
    const rows = (await res.json()) as Record<string, unknown>[]
    return toRemote(rows[0])
  }

  /** 처음 올리기. 이미 줄이 있으면 conflict */
  async function insertSave(session: Session, data: SaveData): Promise<RemoteSave> {
    const res = await call('/rest/v1/saves', {
      method: 'POST',
      token: session.accessToken,
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ user_id: session.userId, data, rev: 1 }),
    })
    if (res.status === 409) throw new SyncError('conflict', '다른 기기가 먼저 올렸어요.')
    if (!res.ok) throw new SyncError('server', `창고에 기록을 올리지 못했어요. (${res.status})`)
    const rows = (await res.json()) as Record<string, unknown>[]
    return toRemote(rows[0]) as RemoteSave
  }

  /** rev가 그대로일 때만 바꾼다 (그사이 다른 기기가 바꿨으면 conflict) */
  async function updateSave(session: Session, data: SaveData, rev: number): Promise<RemoteSave> {
    const res = await call(`/rest/v1/saves?user_id=eq.${session.userId}&rev=eq.${rev}`, {
      method: 'PATCH',
      token: session.accessToken,
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ data, rev: rev + 1, updated_at: new Date(now()).toISOString() }),
    })
    if (!res.ok) throw new SyncError('server', `창고에 기록을 올리지 못했어요. (${res.status})`)
    const rows = (await res.json()) as Record<string, unknown>[]
    if (rows.length === 0) throw new SyncError('conflict', '다른 기기가 먼저 바꿨어요.')
    return toRemote(rows[0]) as RemoteSave
  }

  /** 표에 바로 부탁하기 (알림 주소 등) */
  async function rest(session: Session, method: string, path: string, body?: unknown, prefer?: string): Promise<Response> {
    const res = await call(`/rest/v1/${path}`, {
      method,
      token: session.accessToken,
      headers: prefer ? { Prefer: prefer } : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (res.status === 401) throw new SyncError('auth', '로그인이 끝났어요. 다시 로그인해 주세요.')
    return res
  }

  /** 창고의 작은 프로그램(Edge Function) 부르기 */
  async function invoke(session: Session, name: string, body: unknown): Promise<Record<string, unknown>> {
    const res = await call(`/functions/v1/${name}`, { method: 'POST', token: session.accessToken, body: JSON.stringify(body) })
    const out = await readJson(res)
    if (!res.ok) throw new SyncError('server', `창고 프로그램이 대답하지 않았어요. (${res.status})`)
    return out
  }

  /** 계정 도우미 프로그램 (비밀번호 바꾸기, 복구 코드, 계정 지우기). 로그인 없이 부르는 건 reset-password 하나뿐 */
  async function account(session: Session | null, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const res = await call('/functions/v1/account', { method: 'POST', token: session?.accessToken, body: JSON.stringify(body) })
    const out = await readJson(res)
    if (res.ok) return out
    const message = typeof out.message === 'string' ? out.message : `창고 프로그램이 대답하지 않았어요. (${res.status})`
    const code = String(out.code ?? '')
    if (code === 'wrong-password' || code === 'wrong-code') throw new SyncError('wrong-login', message)
    if (code === 'weak-password') throw new SyncError('weak-password', message)
    if (code === 'auth') throw new SyncError('auth', message)
    throw new SyncError('server', message)
  }

  /** 주간 친구 랭킹 (아이디와 이번 주 경험치만) */
  async function league(session: Session, weekStart: string): Promise<LeagueRow[]> {
    const res = await call('/rest/v1/rpc/league_week', { method: 'POST', token: session.accessToken, body: JSON.stringify({ week_start: weekStart }) })
    if (res.status === 401) throw new SyncError('auth', '로그인이 끝났어요. 다시 로그인해 주세요.')
    if (!res.ok) throw new SyncError('server', `랭킹을 받아 오지 못했어요. (${res.status})`)
    const rows = (await res.json()) as Record<string, unknown>[]
    return rows.map((r) => ({ loginId: String(r.login_id), xp: Number(r.xp) || 0, me: r.me === true }))
  }

  return { signUp, signIn, signOut, fresh, getSave, insertSave, updateSave, rest, invoke, account, league }
}

export type SyncClient = ReturnType<typeof createClient>
