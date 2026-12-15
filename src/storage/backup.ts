// 백업 코드: 일기장(SaveData)을 긴 글자 묶음으로 바꿔서 메모장·카톡에 붙여 둘 수 있게 한다.
//
// 모양: NIHONGO1.z.<내용>.<검사 번호 8자리>
//  - NIHONGO1 : 백업 코드 1번 양식이라는 이름표
//  - z / j    : z = 압축(크기를 줄여 접어 둠), j = 압축 안 함 (압축 기능이 없는 폰용)
//  - 내용      : 일기장 JSON을 (압축해서) base64url 글자로 바꾼 것
//  - 검사 번호 : 내용에서 계산한 번호. 붙여 넣다가 글자가 빠지거나 바뀌면 번호가 안 맞아서 알아챈다
import { CURRENT_VERSION, migrate, type SaveData } from './save.ts'

export const BACKUP_TAG = 'NIHONGO1'
/** 이 날수가 지나면 "백업할 때가 됐어요" 안내 */
export const BACKUP_REMIND_DAYS = 7
/** 이만큼은 풀어야 백업 안내를 띄운다 (처음 깔자마자 잔소리하지 않게) */
export const BACKUP_REMIND_MIN_ANSWERS = 20

const CODE_PATTERN = /NIHONGO1\.([zj])\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})/

export type ReadResult =
  | { ok: true; data: SaveData }
  | { ok: false; reason: 'empty' | 'notCode' | 'broken' | 'newer' }

/** 백업 코드를 만든다 */
export async function makeBackupCode(data: SaveData): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  const packed = await compress(bytes)
  const kind = packed ? 'z' : 'j'
  const body = toBase64Url(packed ?? bytes)
  return `${BACKUP_TAG}.${kind}.${body}.${checksum(body)}`
}

/** 백업 코드를 읽는다. 붙여 넣을 때 섞인 띄어쓰기·줄바꿈·앞뒤 글자는 무시한다 */
export async function readBackupCode(text: string): Promise<ReadResult> {
  const squeezed = text.replace(/\s+/g, '')
  if (!squeezed) return { ok: false, reason: 'empty' }
  const m = CODE_PATTERN.exec(squeezed)
  if (!m) return { ok: false, reason: squeezed.includes(BACKUP_TAG) ? 'broken' : 'notCode' }
  const [, kind, body, sum] = m
  if (checksum(body) !== sum) return { ok: false, reason: 'broken' }

  let raw: unknown
  try {
    const bytes = fromBase64Url(body)
    const json = kind === 'z' ? await decompress(bytes) : bytes
    raw = JSON.parse(new TextDecoder().decode(json))
  } catch {
    return { ok: false, reason: 'broken' }
  }
  if (typeof raw === 'object' && raw !== null && typeof (raw as { version?: unknown }).version === 'number') {
    if ((raw as { version: number }).version > CURRENT_VERSION) return { ok: false, reason: 'newer' }
  }
  const data = migrate(raw)
  return data ? { ok: true, data } : { ok: false, reason: 'broken' }
}

/** 읽지 못했을 때 보여 줄 쉬운 말 */
export function readErrorText(reason: Exclude<ReadResult, { ok: true }>['reason']): string {
  switch (reason) {
    case 'empty':
      return '붙여 넣은 글자가 없어요. 백업 코드를 붙여 넣어 주세요.'
    case 'notCode':
      return '백업 코드가 아닌 것 같아요. NIHONGO1 로 시작하는 글자를 통째로 붙여 넣어 주세요.'
    case 'broken':
      return '백업 코드가 중간에 잘렸거나 글자가 바뀌었어요. 처음부터 끝까지 다시 복사해 주세요.'
    case 'newer':
      return '더 새 버전 앱에서 만든 코드예요. 마이 → 업데이트 확인으로 앱을 먼저 새로 바꿔 주세요.'
  }
}

/** 백업 안내를 띄울지: 어느 정도 공부했고, 백업한 적이 없거나 7일이 지났으면 */
export function needsBackup(data: SaveData, now: Date): boolean {
  if (data.history.length < BACKUP_REMIND_MIN_ANSWERS) return false
  const last = data.backup?.lastAt
  if (!last) return true
  const days = (now.getTime() - new Date(last).getTime()) / 86_400_000
  return !(days < BACKUP_REMIND_DAYS)
}

/** 마지막 백업이 언제였는지 쉬운 말로 */
export function lastBackupText(data: SaveData, now: Date): string {
  const last = data.backup?.lastAt
  if (!last) return '아직 백업한 적이 없어요'
  const days = Math.floor((now.getTime() - new Date(last).getTime()) / 86_400_000)
  if (days <= 0) return '마지막 백업: 오늘'
  if (days === 1) return '마지막 백업: 어제'
  return `마지막 백업: ${days}일 전`
}

// ── 아래는 글자 바꾸기 도구들 ──

/** 압축 (폰에 압축 기능이 없으면 null) */
async function compress(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

async function decompress(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** 검사 번호 (FNV-1a 방식, 8자리 16진수) */
export function checksum(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}
