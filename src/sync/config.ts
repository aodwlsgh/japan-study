// Supabase(무료 인터넷 창고) 연결 정보.
// URL과 공개 열쇠(publishable key)는 앱 안에 들어가도 되는 값이다.
// 창고의 "각자 자기 기록만" 자물쇠 규칙(RLS)이 기록을 지킨다.
// 비어 있으면 로그인 기능이 "준비 중"으로 보인다.
// (점검 로봇은 VITE_SUPABASE_URL / VITE_SUPABASE_KEY 로 가짜 창고를 넣을 수 있다)
// 일본어 앱 전용 창고 "dalkong japan" (도쿄, Phase 8에서 연결)
const PROJECT_URL = 'https://tycoagvrwfityneuispl.supabase.co'
const PROJECT_KEY = 'sb_publishable_6Vhj2D40LwyJ1_hx7Zuqbw_MaiI3yRe'
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? PROJECT_URL
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? PROJECT_KEY

/** 아이디 로그인: 아이디를 이 모양의 가짜 메일 주소로 바꿔서 쓴다 (메일은 보내지 않는다) */
export const ID_EMAIL_DOMAIN = 'users.nihongo.dalkong.app'

export function syncConfigured(): boolean {
  return SUPABASE_URL !== '' && SUPABASE_KEY !== ''
}
