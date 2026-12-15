import Dalkong from '../components/Dalkong'
import { MAX_HEARTS } from '../storage/save'

type Props = { resumeCount?: number; onRecover: () => void; onHome: () => void }

/** 하트가 0개가 됐을 때 */
export default function HeartsOutScreen({ resumeCount, onRecover, onHome }: Props) {
  return (
    <main className="screen result">
      <div className="bubble">
        하트가 다 떨어졌어요
        <br />
        괜찮아요! 틀렸던 문제를 다시 풀면 하트가 돌아와요.
      </div>
      <Dalkong size={150} mood="sad" className="mascot" />
      <p className="hearts-out-info">한 문제 맞힐 때마다 하트 1개 회복 (최대 {MAX_HEARTS}개)</p>
      <button className="big-button" onClick={onRecover}>
        {resumeCount ? '하트 충전 이어서 하기' : '하트 충전 퀘스트 시작'}
      </button>
      <button className="text-button" onClick={onHome}>
        나중에 할게요
      </button>
    </main>
  )
}
