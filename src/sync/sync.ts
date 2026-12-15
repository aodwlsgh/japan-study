// 동기화: 이 폰 기록과 창고 기록을 맞춘다.
// 이 폰에는 "마지막으로 맞춘 기록(base)"과 그때의 rev를 저장해 둔다.
//  - 창고가 그대로면  → 이 폰에서 바뀐 것만 올린다
//  - 창고가 바뀌었으면 → 3방향으로 합쳐서 올린다
//  - 처음 연결인데 양쪽 다 공부 기록이 있으면 → 사용자가 고른다 (choice)
import type { KeyValueStore, SaveData } from '../storage/save.ts'
import { SyncError, type RemoteSave, type Session, type SyncClient } from './client.ts'
import { isFreshSave, mergeSaves } from './merge.ts'

export const SYNC_KEY = 'japan-study:sync'

export type SyncState = {
  session: Session
  /** 마지막으로 창고와 맞춘 rev (처음 연결이면 null) */
  rev: number | null
  base: SaveData | null
  lastSyncedAt: string | null
}

export type SyncOutcome =
  | { kind: 'synced'; save: SaveData; state: SyncState; changed: boolean }
  | { kind: 'choice'; local: SaveData; remote: RemoteSave; state: SyncState }

export function loadSyncState(store: KeyValueStore): SyncState | null {
  try {
    const text = store.getItem(SYNC_KEY)
    if (!text) return null
    const s = JSON.parse(text) as SyncState
    return s && s.session && typeof s.session.accessToken === 'string' ? s : null
  } catch {
    return null
  }
}

export function writeSyncState(store: KeyValueStore & Pick<Storage, 'removeItem'>, state: SyncState | null): void {
  try {
    if (state) store.setItem(SYNC_KEY, JSON.stringify(state))
    else store.removeItem(SYNC_KEY)
  } catch {
    // 저장 공간이 꽉 찼으면 다음에 다시 맞춘다
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export async function syncNow(client: SyncClient, state: SyncState, local: SaveData, now: Date): Promise<SyncOutcome> {
  let session = await client.fresh(state.session)
  const stamp = now.toISOString()
  for (let attempt = 0; attempt < 3; attempt++) {
    const remote = await client.getSave(session)
    try {
      if (!remote) {
        const put = await client.insertSave(session, local)
        return done(local, put.rev, true)
      }
      if (state.rev === null || state.base === null) {
        // 처음 연결
        if (isFreshSave(local) || same(local, remote.data)) return done(keepLocalSettings(remote.data, local), remote.rev, true)
        if (isFreshSave(remote.data)) {
          const put = await client.updateSave(session, local, remote.rev)
          return done(local, put.rev, true)
        }
        return { kind: 'choice', local, remote, state: { ...state, session } }
      }
      if (remote.rev === state.rev) {
        if (same(local, state.base)) return done(local, remote.rev, false)
        const put = await client.updateSave(session, local, remote.rev)
        return done(local, put.rev, true)
      }
      // 창고가 바뀌었다 → 합치기
      const merged = mergeSaves(state.base, local, remote.data)
      const put = await client.updateSave(session, merged, remote.rev)
      return done(merged, put.rev, true)
    } catch (e) {
      if (e instanceof SyncError && e.code === 'conflict') {
        session = await client.fresh(session)
        continue
      }
      throw e
    }
  }
  throw new SyncError('conflict', '다른 기기와 동시에 바꾸는 중이에요. 잠시 뒤 다시 해 주세요.')

  function done(save: SaveData, rev: number, changed: boolean): SyncOutcome {
    return { kind: 'synced', save, state: { session, rev, base: save, lastSyncedAt: stamp }, changed }
  }
}

/** 처음 연결에서 사용자가 고른 기록으로 맞춘다. 'local' = 이 폰 기록을 창고에 올림, 'remote' = 창고 기록을 받음 */
export async function resolveChoice(
  client: SyncClient,
  state: SyncState,
  pick: 'local' | 'remote',
  local: SaveData,
  remote: RemoteSave,
  now: Date,
): Promise<SyncOutcome> {
  const session = await client.fresh(state.session)
  const stamp = now.toISOString()
  if (pick === 'remote') {
    const save = keepLocalSettings(remote.data, local)
    return { kind: 'synced', save, state: { session, rev: remote.rev, base: save, lastSyncedAt: stamp }, changed: true }
  }
  const put = await client.updateSave(session, local, remote.rev)
  return { kind: 'synced', save: local, state: { session, rev: put.rev, base: local, lastSyncedAt: stamp }, changed: true }
}

/** 목소리 같은 설정은 이 폰 것을 그대로 쓴다 */
function keepLocalSettings(save: SaveData, local: SaveData): SaveData {
  return { ...save, settings: local.settings }
}
