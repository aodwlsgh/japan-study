import { describe, expect, it } from 'vitest'
import { createClient, SyncError, type Session } from './client.ts'

const session: Session = { accessToken: 'at', refreshToken: 'rt', expiresAt: 9e9, userId: 'u1', loginId: 'dalkong' }

function clientReturning(status: number, body: unknown, seen: { url?: string; auth?: string | null; body?: unknown } = {}) {
  const fetchFn = (async (url: string, init: RequestInit) => {
    seen.url = url
    seen.auth = (init.headers as Record<string, string>).Authorization ?? null
    seen.body = JSON.parse(String(init.body))
    return new Response(JSON.stringify(body), { status })
  }) as unknown as typeof fetch
  return createClient({ url: 'https://x.test', key: 'pk', emailDomain: 'users.nihongo.dalkong.app', fetch: fetchFn })
}

describe('계정 도우미 부르기', () => {
  it('로그인 표를 들고 account 프로그램을 부른다', async () => {
    const seen: { url?: string; auth?: string | null; body?: unknown } = {}
    const out = await clientReturning(200, { code: 'K1QQ-M2XH-9RTB' }, seen).account(session, { action: 'make-recovery', password: 'pw' })
    expect(out.code).toBe('K1QQ-M2XH-9RTB')
    expect(seen.url).toBe('https://x.test/functions/v1/account')
    expect(seen.auth).toBe('Bearer at')
    expect(seen.body).toEqual({ action: 'make-recovery', password: 'pw' })
  })

  it('비밀번호를 잊었을 때는 로그인 표 없이 부른다', async () => {
    const seen: { auth?: string | null } = {}
    await clientReturning(200, { ok: true }, seen).account(null, { action: 'reset-password' })
    expect(seen.auth).toBeNull()
  })

  it('창고가 보낸 한국어 안내를 그대로 보여 준다', async () => {
    const wrong = clientReturning(400, { code: 'wrong-password', message: '지금 비밀번호가 맞지 않아요.' })
    await expect(wrong.account(session, {})).rejects.toMatchObject({ code: 'wrong-login', message: '지금 비밀번호가 맞지 않아요.' })
    const locked = clientReturning(429, { code: 'locked', message: '여러 번 틀려서 1시간 동안 잠겼어요.' })
    await expect(locked.account(null, {})).rejects.toBeInstanceOf(SyncError)
    await expect(locked.account(null, {})).rejects.toMatchObject({ code: 'server', message: '여러 번 틀려서 1시간 동안 잠겼어요.' })
    const weak = clientReturning(400, { code: 'weak-password', message: '새 비밀번호는 8자 이상으로 써 주세요.' })
    await expect(weak.account(session, {})).rejects.toMatchObject({ code: 'weak-password' })
  })
})
