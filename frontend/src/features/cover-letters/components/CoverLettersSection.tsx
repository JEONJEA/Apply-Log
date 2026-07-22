import { answerStatusLabel, answerStatusOptions } from '../labels'
import type { AnswerStatus, CoverLetterQuestion } from '../types'
import { codePointCount, formatCharacterCount } from '../utils'
import type { EditableCoverLetter } from '../../application-workspace/hooks/useApplicationEditor'

type ViewProps = { mode: 'view'; questions: CoverLetterQuestion[] }
type EditProps = {
  mode: 'edit'
  questions: EditableCoverLetter[]
  onAdd: () => void
  onPatch: (key: string, patch: Partial<EditableCoverLetter>) => void
  onPatchAnswer: (key: string, patch: { content?: string; status?: AnswerStatus }) => void
  onRemove: (key: string) => void
  onRestore: (key: string) => void
}

type Props = ViewProps | EditProps

function displayDate(value: string | null) { return value ? new Date(value).toLocaleString('ko-KR') : null }

export function CoverLettersSection(props: Props) {
  if (props.mode === 'edit') return <EditableCoverLetters {...props} />
  return <section className="panel cover-letters" aria-labelledby="cover-letters-title">
    <div className="section-heading-row"><div><h2 id="cover-letters-title">자기소개서</h2><p className="field-help">문항마다 현재 답변 하나만 표시합니다.</p></div></div>
    {props.questions.length === 0 ? <p className="empty-state">등록된 자기소개서가 없습니다.</p> : <ol className="cover-letter-list">{props.questions.map((question) => <li key={question.id} className="cover-letter-card">
      <div className="cover-letter-card-heading"><h3><span className="stage-sequence">{question.sequence}</span>자기소개서 문항</h3><span className="muted">답변 제한 {question.characterLimit == null ? '20,000자' : `${formatCharacterCount(question.characterLimit)}자`}</span></div>
      <p className="text-block cover-letter-question-content">{question.content || '문항 미입력'}</p>
      <div className="cover-letter-answer"><h4>현재 답변</h4>{question.answer ? <><div className="answer-meta"><span className="status-badge">{answerStatusLabel[question.answer.status]}</span><span>{formatCharacterCount(question.answer.characterCount)}자</span>{question.answer.submittedAt && <span>제출 완료 {displayDate(question.answer.submittedAt)}</span>}</div><p className="text-block cover-letter-answer-content">{question.answer.content}</p></> : <p className="empty-answer">저장된 답변이 없습니다.</p>}</div>
    </li>)}</ol>}
  </section>
}

function EditableCoverLetters({ questions, onAdd, onPatch, onPatchAnswer, onRemove, onRestore }: EditProps) {
  return <section className="panel cover-letters" aria-labelledby="cover-letters-title">
    <div className="section-heading-row"><div><h2 id="cover-letters-title">자기소개서</h2><p className="field-help">문항과 답변은 전체 저장을 눌러야 서버에 반영됩니다. 답변의 줄바꿈과 공백은 그대로 저장됩니다.</p></div><button type="button" onClick={onAdd}>자기소개서 문항 추가</button></div>
    {questions.filter((question) => !question.deleted).length === 0 && <p className="empty-state">등록된 자기소개서가 없습니다.</p>}
    <ol className="cover-letter-list">{questions.filter((question) => !question.deleted).map((question) => {
      const answer = question.answer ?? { content: '', status: 'DRAFT' as const }
      const count = codePointCount(answer.content)
      const recommendationExceeded = question.characterLimit != null && count > question.characterLimit
      const systemExceeded = count > 20_000
      return <li key={question.key} className="cover-letter-card">
        <div className="filter-grid"><label>문항 순서<input aria-label="문항 순서" type="number" min="1" value={question.sequence} onChange={(event) => onPatch(question.key, { sequence: Number(event.target.value) })} /></label><label>권장 글자 수<input aria-label="권장 글자 수" type="number" min="1" max="20000" value={question.characterLimit ?? ''} onChange={(event) => onPatch(question.key, { characterLimit: event.target.value ? Number(event.target.value) : null })} /></label></div>
        <label>문항<textarea aria-label="문항" rows={4} value={question.content} onChange={(event) => onPatch(question.key, { content: event.target.value })} /></label>
        <div className="cover-letter-answer"><h4>답변</h4><label>답변 내용<textarea aria-label="답변 내용" rows={8} value={answer.content} onChange={(event) => onPatchAnswer(question.key, { content: event.target.value })} /></label><p className={`character-counter${recommendationExceeded || systemExceeded ? ' over-limit' : ''}`}>{formatCharacterCount(count)} / {formatCharacterCount(question.characterLimit ?? 20_000)}</p>{recommendationExceeded && <p className="field-error" role="status">{formatCharacterCount(count - question.characterLimit!)}자 초과했지만 저장할 수 있습니다.</p>}{systemExceeded && <p className="field-error" role="alert">답변은 최대 20,000자까지 작성할 수 있습니다.</p>}<label>답변 상태<select aria-label="답변 상태" value={answer.status} onChange={(event) => onPatchAnswer(question.key, { status: event.target.value as typeof answer.status })}>{answerStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
        <div className="button-row"><button type="button" className="danger" onClick={() => onRemove(question.key)}>항목 삭제</button></div>
      </li>
    })}</ol>
    {questions.filter((question) => question.deleted).map((question) => <p key={question.key} className="field-help">{question.sequence}번 문항은 삭제 예정입니다. <button type="button" className="secondary" onClick={() => onRestore(question.key)}>삭제 취소</button></p>)}
  </section>
}
