import Dalkong from '../components/Dalkong'
import { LoginForm } from '../components/AccountPanel'
import type { SyncApi } from '../sync/useSync'

/** 로그인하지 않은 상태에서 앱을 열면: 아이디 만들기 / 로그인 (로그인해야 시작할 수 있다) */
export default function WelcomeScreen({ sync }: { sync: SyncApi }) {
  // 로그인에 성공하면 sync.loginId가 생겨서 App이 이 화면을 저절로 닫는다
  return (
    <main className="screen welcome-screen">
      <div className="welcome-hero">
        <Dalkong size={150} pose="front" mood="happy" />
        <h1>달콩이 일본어 코치</h1>
        <p>하루 15분, 달콩이랑 히라가나부터 JLPT N4까지 가요!</p>
      </div>
      <section className="setting-card welcome-card" aria-label="아이디로 시작하기">
        <h2>아이디로 시작하기</h2>
        <p className="small-note">아이디가 있으면 폰을 바꿔도 기록이 이어지고, 공부 알림도 받을 수 있어요.</p>
        <LoginForm sync={sync} initialMode="signup" />
      </section>
      <p className="small-note welcome-note">
        비밀번호는 메일로 찾을 수 없어요. 꼭 메모해 두세요. 처음 가입할 때는 인터넷이 필요해요.
      </p>
    </main>
  )
}
