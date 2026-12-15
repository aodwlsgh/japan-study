import { describe, expect, it } from 'vitest'
import { checksum, lastBackupText, makeBackupCode, needsBackup, readBackupCode, readErrorText } from './backup.ts'
import { createEmptySave, type SaveData } from './save.ts'

const NOW = new Date('2026-12-10T12:00:00Z')

function sample(): SaveData {
  const s = createEmptySave(NOW)
  s.xp = 345
  s.hearts = 3
  s.streak = { ...s.streak, count: 4, best: 6 }
  s.lessons = { 's1-pos': { bestCorrect: 9, total: 12, timesCompleted: 2, lastCompletedAt: NOW.toISOString() } }
  s.settings = { sound: false, autoSpeak: true, voice: 'Ava' }
  s.history = Array.from({ length: 3000 }, (_, i) => ({
    q: `s1-pos-${(i % 12) + 1}`,
    ok: i % 3 !== 0,
    at: new Date(NOW.getTime() - i * 60_000).toISOString(),
    retry: false,
  }))
  return s
}

describe('백업 코드 만들기 → 읽기', () => {
  it('만든 코드를 읽으면 똑같은 기록이 돌아온다', async () => {
    const data = sample()
    const code = await makeBackupCode(data)
    expect(code.startsWith('NIHONGO1.z.')).toBe(true)
    const back = await readBackupCode(code)
    expect(back).toEqual({ ok: true, data })
  })

  it('압축 덕분에 기록 3000개도 코드가 짧다 (원래 크기의 1/5 미만)', async () => {
    const data = sample()
    const code = await makeBackupCode(data)
    expect(code.length).toBeLessThan(JSON.stringify(data).length / 5)
  })

  it('카톡처럼 줄바꿈·띄어쓰기·앞뒤 글이 섞여도 읽는다', async () => {
    const data = sample()
    const code = await makeBackupCode(data)
    const messy = `달콩이 백업이에요\n${code.slice(0, 40)}\n ${code.slice(40, 90)}\r\n${code.slice(90)}  \n잘 보관하기!`
    expect(await readBackupCode(messy)).toEqual({ ok: true, data })
  })

  it('한글이 들어간 기록도 깨지지 않는다', async () => {
    const data = sample()
    data.settings.voice = '유나 (향상됨)'
    expect(await readBackupCode(await makeBackupCode(data))).toEqual({ ok: true, data })
  })
})

describe('잘못된 코드 알아채기', () => {
  it('빈 글자', async () => {
    expect(await readBackupCode('  \n ')).toEqual({ ok: false, reason: 'empty' })
  })

  it('백업 코드가 아닌 글', async () => {
    expect(await readBackupCode('안녕하세요')).toEqual({ ok: false, reason: 'notCode' })
  })

  it('끝이 잘린 코드', async () => {
    const code = await makeBackupCode(sample())
    expect(await readBackupCode(code.slice(0, code.length - 20))).toEqual({ ok: false, reason: 'broken' })
  })

  it('중간 글자 하나가 바뀐 코드', async () => {
    const code = await makeBackupCode(sample())
    const i = 50
    const changed = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1)
    expect(await readBackupCode(changed)).toEqual({ ok: false, reason: 'broken' })
  })

  it('검사 번호는 맞지만 내용이 일기장이 아닌 경우', async () => {
    const body = btoa(JSON.stringify({ hello: 1 })).replace(/=+$/, '')
    expect(await readBackupCode(`NIHONGO1.j.${body}.${checksum(body)}`)).toEqual({ ok: false, reason: 'broken' })
  })

  it('더 새 버전 앱에서 만든 코드', async () => {
    const body = btoa(JSON.stringify({ ...sample(), version: 99 })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    expect(await readBackupCode(`NIHONGO1.j.${body}.${checksum(body)}`)).toEqual({ ok: false, reason: 'newer' })
  })

  it('압축 안 한 옛날 1번 양식 일기장도 새 모양으로 바꿔 읽는다', async () => {
    const v1 = { version: 1, createdAt: NOW.toISOString(), history: [], lessons: {} }
    const body = btoa(JSON.stringify(v1)).replace(/=+$/, '')
    const r = await readBackupCode(`NIHONGO1.j.${body}.${checksum(body)}`)
    expect(r.ok && r.data.version).toBe(2)
  })

  it('모든 이유에 쉬운 안내 문장이 있다', () => {
    for (const r of ['empty', 'notCode', 'broken', 'newer'] as const) expect(readErrorText(r).length).toBeGreaterThan(10)
  })
})

describe('백업 안내', () => {
  it('거의 안 풀었으면 안내하지 않는다', () => {
    expect(needsBackup(createEmptySave(NOW), NOW)).toBe(false)
  })

  it('20문제 넘게 풀고 백업한 적 없으면 안내', () => {
    expect(needsBackup(sample(), NOW)).toBe(true)
  })

  it('백업한 지 7일 안 됐으면 안내 안 함, 7일 지나면 안내', () => {
    const s = sample()
    s.backup = { lastAt: new Date(NOW.getTime() - 6 * 86_400_000).toISOString() }
    expect(needsBackup(s, NOW)).toBe(false)
    s.backup = { lastAt: new Date(NOW.getTime() - 7 * 86_400_000).toISOString() }
    expect(needsBackup(s, NOW)).toBe(true)
  })

  it('마지막 백업을 쉬운 말로', () => {
    const s = sample()
    expect(lastBackupText(s, NOW)).toBe('아직 백업한 적이 없어요')
    s.backup = { lastAt: NOW.toISOString() }
    expect(lastBackupText(s, NOW)).toBe('마지막 백업: 오늘')
    s.backup = { lastAt: new Date(NOW.getTime() - 3 * 86_400_000).toISOString() }
    expect(lastBackupText(s, NOW)).toBe('마지막 백업: 3일 전')
  })
})
