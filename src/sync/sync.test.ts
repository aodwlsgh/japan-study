import { describe, expect, it } from 'vitest'
import { createEmptySave, type SaveData } from '../storage/save.ts'
import { createClient, SyncError } from './client.ts'
import { createFakeServer } from './fake-server.ts'
import { resolveChoice, syncNow, type SyncState } from './sync.ts'

const NOW = new Date('2026-12-14T10:00:00Z')
function setup() {
  const server = createFakeServer()
  const client = createClient({ url: 'https://fake.supabase.co', key: 'pk', emailDomain: 'users.test', fetch: server.fetch, now: () => NOW.getTime() })
  return { server, client }
}
const studied = (xp: number, q = 'a'): SaveData => ({
  ...createEmptySave(NOW),
  xp,
  history: [{ q, ok: true, at: "2026-12-10T09:00:00Z", retry: false }],
})
const fresh = (session: SyncState['session']): SyncState => ({ session, rev: null, base: null, lastSyncedAt: null })

describe('아이디 로그인', () => {
  it('가입 → 로그인 → 같은 아이디 가입은 막힘 → 틀린 비밀번호', async () => {
    const { client } = setup()
    const s = await client.signUp('Dalkong_01', 'password1')
    expect(s.loginId).toBe('dalkong_01')
    expect((await client.signIn('dalkong_01', 'password1')).userId).toBe(s.userId)
    await expect(client.signUp('dalkong_01', 'password2')).rejects.toMatchObject({ code: 'id-taken' })
    await expect(client.signIn('dalkong_01', 'nope-nope')).rejects.toMatchObject({ code: 'wrong-login' })
  })

  it('아이디·비밀번호 규칙을 먼저 확인한다', async () => {
    const { client } = setup()
    await expect(client.signUp('ab', 'password1')).rejects.toMatchObject({ code: 'bad-id' })
    await expect(client.signUp('한글아이디', 'password1')).rejects.toMatchObject({ code: 'bad-id' })
    await expect(client.signUp('dalkong', 'short')).rejects.toMatchObject({ code: 'weak-password' })
  })

  it('인터넷이 없으면 쉬운 말로 알려 준다', async () => {
    const client = createClient({ url: 'https://x', key: 'k', emailDomain: 'd', fetch: (async () => { throw new TypeError('offline') }) as typeof fetch })
    const err = await client.signIn('dalkong', 'password1').catch((e) => e)
    expect(err).toBeInstanceOf(SyncError)
    expect(err.code).toBe('network')
  })
})

describe('동기화', () => {
  it('처음 로그인: 창고가 비었으면 이 폰 기록을 올린다', async () => {
    const { server, client } = setup()
    const session = await client.signUp('dalkong', 'password1')
    const out = await syncNow(client, fresh(session), studied(50), NOW)
    expect(out.kind).toBe('synced')
    expect(server.rows.get(session.userId)?.rev).toBe(1)
  })

  it('새 폰(빈 기록)에서 로그인하면 창고 기록을 받는다. 설정은 새 폰 것', async () => {
    const { client } = setup()
    const s1 = await client.signUp('dalkong', 'password1')
    await syncNow(client, fresh(s1), studied(50), NOW)
    const s2 = await client.signIn('dalkong', 'password1')
    const empty = { ...createEmptySave(NOW), settings: { sound: false } }
    const out = await syncNow(client, fresh(s2), empty, NOW)
    expect(out.kind === 'synced' && out.save.xp).toBe(50)
    expect(out.kind === 'synced' && out.save.settings.sound).toBe(false)
  })

  it('양쪽 다 공부 기록이 있으면 고르게 하고, 고른 대로 맞춘다', async () => {
    const { server, client } = setup()
    const s1 = await client.signUp('dalkong', 'password1')
    await syncNow(client, fresh(s1), studied(50), NOW)
    const s2 = await client.signIn('dalkong', 'password1')
    const out = await syncNow(client, fresh(s2), studied(30, 'b'), NOW)
    expect(out.kind).toBe('choice')
    if (out.kind !== 'choice') return
    const picked = await resolveChoice(client, out.state, 'local', out.local, out.remote, NOW)
    expect(picked.kind === 'synced' && picked.save.xp).toBe(30)
    expect((server.rows.get(s1.userId)?.data as SaveData | undefined)?.xp).toBe(30)
  })

  it('두 폰에서 따로 공부해도 합쳐진다', async () => {
    const { server, client } = setup()
    const s1 = await client.signUp('dalkong', 'password1')
    const a0 = await syncNow(client, fresh(s1), studied(50), NOW)
    if (a0.kind !== 'synced') throw new Error()
    const s2 = await client.signIn('dalkong', 'password1')
    const b0 = await syncNow(client, fresh(s2), createEmptySave(NOW), NOW)
    if (b0.kind !== 'synced') throw new Error()

    // 폰 A: +20 XP 하고 올림
    const a1 = await syncNow(client, a0.state, { ...a0.save, xp: 70, history: [...a0.save.history, { q: 'x', ok: true, at: '2026-12-14T11:00:00Z', retry: false }] }, NOW)
    expect(a1.kind).toBe('synced')
    // 폰 B: 그사이 +10 XP → 합치면 80
    const b1 = await syncNow(client, b0.state, { ...b0.save, xp: 60, history: [...b0.save.history, { q: 'y', ok: false, at: '2026-12-14T12:00:00Z', retry: false }] }, NOW)
    if (b1.kind !== 'synced') throw new Error()
    expect(b1.save.xp).toBe(80)
    expect(b1.save.history.map((h) => h.q)).toEqual(['a', 'x', 'y'])
    expect((server.rows.get(s1.userId)?.data as SaveData | undefined)?.xp).toBe(80)
  })

  it('바뀐 게 없으면 올리지 않는다', async () => {
    const { server, client } = setup()
    const s1 = await client.signUp('dalkong', 'password1')
    const a0 = await syncNow(client, fresh(s1), studied(50), NOW)
    if (a0.kind !== 'synced') throw new Error()
    const again = await syncNow(client, a0.state, a0.save, NOW)
    expect(again.kind === 'synced' && again.changed).toBe(false)
    expect(server.rows.get(s1.userId)?.rev).toBe(1)
  })

  it('다른 사람 기록은 볼 수 없다 (자물쇠 규칙 흉내)', async () => {
    const { client } = setup()
    const me = await client.signUp('dalkong', 'password1')
    await syncNow(client, fresh(me), studied(50), NOW)
    const friend = await client.signUp('friend', 'password1')
    expect(await client.getSave(friend)).toBeNull()
  })
})
