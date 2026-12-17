import { describe, expect, it } from 'vitest'
import { installNote, notifySettingsPath, phoneKind, soundHelp, voiceHelp } from './device.ts'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const GALAXY = 'Mozilla/5.0 (Linux; Android 14; SM-S921U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
const SAMSUNG_INTERNET = 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

describe('phoneKind', () => {
  it('아이폰', () => expect(phoneKind(IPHONE, 'iPhone', 5)).toBe('ios'))
  it('아이패드는 Mac인 척해도 아이폰 쪽', () => expect(phoneKind(MAC, 'MacIntel', 5)).toBe('ios'))
  it('갤럭시 크롬', () => expect(phoneKind(GALAXY, 'Linux armv8l', 5)).toBe('android'))
  it('삼성 인터넷', () => expect(phoneKind(SAMSUNG_INTERNET, 'Linux armv8l', 5)).toBe('android'))
  it('컴퓨터', () => expect(phoneKind(MAC, 'MacIntel', 0)).toBe('other'))
})

describe('폰마다 다른 안내', () => {
  it('삼성폰 안내에는 아이폰 말이 없다', () => {
    for (const t of [installNote('android') ?? '', voiceHelp('android'), soundHelp('android'), notifySettingsPath('android')]) {
      expect(t).not.toMatch(/아이폰|Kyoko|무음 스위치/)
    }
  })
  it('아이폰 안내는 예전 그대로', () => {
    expect(installNote('ios')).toBe('기록은 홈 화면 아이콘으로 열었을 때만 이어져요')
    expect(voiceHelp('ios')).toContain('Kyoko')
    expect(soundHelp('ios')).toContain('무음 스위치')
  })
  it('컴퓨터는 설치 안내를 안 보여 준다', () => expect(installNote('other')).toBeNull())
})
