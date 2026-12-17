// 어떤 폰인지 알아보고, 폰마다 다른 안내 문장을 고른다.
// 아이폰과 삼성폰(안드로이드)은 설정 메뉴 이름과 순서가 달라서 안내도 달라야 한다.

export type PhoneKind = 'ios' | 'android' | 'other'

/** 아이폰(아이패드 포함)인지, 안드로이드 폰인지, 그 밖(컴퓨터 등)인지 */
export function phoneKind(
  ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  platform: string = typeof navigator === 'undefined' ? '' : navigator.platform,
  touchPoints: number = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints,
): PhoneKind {
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios'
  // 아이패드는 컴퓨터(Mac)인 척하지만 손가락 터치가 된다
  if (platform === 'MacIntel' && touchPoints > 1) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'other'
}

/** 브라우저로 열었을 때(홈 화면 아이콘이 아닐 때) 보여 줄 한 줄. 없으면 null */
export function installNote(kind: PhoneKind): string | null {
  // 아이폰은 Safari와 홈 화면 앱이 기록을 따로 보관한다
  if (kind === 'ios') return '기록은 홈 화면 아이콘으로 열었을 때만 이어져요'
  // 안드로이드는 크롬과 홈 화면 앱이 기록을 같이 쓴다. 대신 앱처럼 여는 법을 알려 준다
  if (kind === 'android') return '크롬 메뉴(⋮) → "홈 화면에 추가" 또는 "앱 설치"를 누르면 앱처럼 열 수 있어요'
  return null
}

/** 일본어 목소리를 찾지 못했을 때 넣는 방법 */
export function voiceHelp(kind: PhoneKind): string {
  if (kind === 'ios') return '아이폰 설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 일본어 → 목소리(예: Kyoko)를 내려받은 뒤 앱을 다시 열어 주세요.'
  if (kind === 'android')
    return '폰 설정 위쪽 돋보기에서 "텍스트 음성 변환"을 찾아 → 기본 엔진 옆 톱니바퀴 → 음성 데이터(언어)에서 일본어를 내려받은 뒤 앱을 다시 열어 주세요. 메뉴 이름은 폰마다 조금 달라요.'
  return '컴퓨터 설정에서 일본어 음성(읽어 주기 목소리)을 추가한 뒤 브라우저를 다시 열어 주세요.'
}

/** 소리가 안 날 때 볼 곳 */
export function soundHelp(kind: PhoneKind): string {
  if (kind === 'ios') return '소리가 안 나면 ① 폰 옆 무음 스위치 ② 볼륨 버튼을 확인해 주세요.'
  if (kind === 'android') return '소리가 안 나면 ① 볼륨 버튼(미디어 소리) ② 무음·진동 모드를 확인해 주세요.'
  return '소리가 안 나면 컴퓨터 볼륨을 확인해 주세요.'
}

/** 알림이 막혔을 때 다시 켜는 곳 (뒤에 "을"이 붙으니 받침 있는 말로 끝낸다) */
export function notifySettingsPath(kind: PhoneKind): string {
  if (kind === 'ios') return '아이폰 설정 → 알림 → 달콩이일본어 → 알림 허용'
  if (kind === 'android') return '폰 설정 → 애플리케이션 → 달콩이일본어(브라우저로 열었다면 Chrome) → 알림'
  return '브라우저 설정 → 사이트 권한 → 알림'
}
