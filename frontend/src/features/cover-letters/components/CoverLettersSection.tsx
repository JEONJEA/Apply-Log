import { useMemo, useState } from 'react'
import { getApiError } from '../../../api/errors'
import {
  useCoverLetterQuestionsQuery,
  useCreateCoverLetterQuestionMutation,
  useDeleteCoverLetterAnswerMutation,
  useDeleteCoverLetterQuestionMutation,
  useUpdateCoverLetterQuestionMutation,
  useUpsertCoverLetterAnswerMutation,
} from '../hooks'
import { answerStatusLabel } from '../labels'
import type { CoverLetterAnswerInput, CoverLetterQuestion } from '../types'
import { formatCharacterCount } from '../utils'
import { CoverLetterAnswerForm } from './CoverLetterAnswerForm'
import { CoverLetterQuestionForm } from './CoverLetterQuestionForm'

interface Props {
  applicationId: string
}

function displayDate(value: string | null) {
  return value ? new Date(value).toLocaleString('ko-KR') : null
}

function questionInitialValues(question: CoverLetterQuestion) {
  return {
    content: question.content ?? '',
    sequence: String(question.sequence),
    characterLimit: question.characterLimit == null ? '' : String(question.characterLimit),
  }
}

export function CoverLettersSection({ applicationId }: Props) {
  const questions = useCoverLetterQuestionsQuery(applicationId)
  const createQuestion = useCreateCoverLetterQuestionMutation()
  const updateQuestion = useUpdateCoverLetterQuestionMutation()
  const removeQuestion = useDeleteCoverLetterQuestionMutation()
  const upsertAnswer = useUpsertCoverLetterAnswerMutation()
  const removeAnswer = useDeleteCoverLetterAnswerMutation()
  const [adding, setAdding] = useState(false)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null)
  const [editingAnswerId, setEditingAnswerId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const defaultSequence = useMemo(
    () => Math.max(0, ...(questions.data ?? []).map((question) => question.sequence)) + 1,
    [questions.data],
  )

  const clearMessages = () => {
    setFeedback(null)
    setActionError(null)
  }

  const deleteQuestion = async (question: CoverLetterQuestion) => {
    const answerNotice = question.answer ? ' 등록된 답변도 함께 삭제됩니다.' : ''
    if (!window.confirm(`문항 ${question.sequence}을(를) 삭제할까요?${answerNotice} 남은 문항의 순서는 변경되지 않습니다.`)) return
    clearMessages()
    try {
      await removeQuestion.mutateAsync({ applicationId, questionId: question.id })
      setFeedback('자기소개서 문항을 삭제했습니다.')
    } catch (error) {
      setActionError(getApiError(error)?.message ?? '자기소개서 문항 삭제에 실패했습니다.')
    }
  }

  const deleteAnswer = async (question: CoverLetterQuestion) => {
    if (!window.confirm(`문항 ${question.sequence}의 답변을 삭제할까요? 문항은 유지됩니다.`)) return
    clearMessages()
    try {
      await removeAnswer.mutateAsync({ applicationId, questionId: question.id })
      setEditingAnswerId(null)
      setFeedback('자기소개서 답변을 삭제했습니다.')
    } catch (error) {
      setActionError(getApiError(error)?.message ?? '자기소개서 답변 삭제에 실패했습니다.')
    }
  }

  const saveAnswer = async (question: CoverLetterQuestion, input: CoverLetterAnswerInput) => {
    const previous = question.answer?.status
    if (previous !== 'SUBMITTED' && input.status === 'SUBMITTED'
      && !window.confirm('이 답변을 제출 완료 상태로 변경하시겠습니까?')) return
    if (previous === 'SUBMITTED' && input.status === 'DRAFT'
      && !window.confirm('이 답변을 다시 임시 저장 상태로 변경하시겠습니까? 제출 완료 시각이 삭제됩니다.')) return
    clearMessages()
    await upsertAnswer.mutateAsync({ applicationId, questionId: question.id, input })
    setEditingAnswerId(null)
    setFeedback(input.status === 'SUBMITTED' ? '답변을 제출 완료 상태로 저장했습니다.' : '답변을 임시 저장했습니다.')
  }

  return <section className="panel cover-letters" aria-labelledby="cover-letters-title">
    <div className="section-heading-row">
      <div>
        <h2 id="cover-letters-title">자기소개서</h2>
        <p className="field-help">MVP에서는 문항마다 현재 답변 하나만 유지하며, 답변 상태는 전체 지원 상태와 자동으로 연동되지 않습니다.</p>
      </div>
      {!adding && <button type="button" onClick={() => {
        clearMessages()
        createQuestion.reset()
        setEditingQuestionId(null)
        setAdding(true)
      }}>문항 추가</button>}
    </div>

    {adding && <CoverLetterQuestionForm
      defaultSequence={defaultSequence}
      submitLabel="문항 등록"
      pending={createQuestion.isPending}
      error={createQuestion.error}
      onCancel={() => { createQuestion.reset(); setAdding(false) }}
      onSubmit={async (input) => {
        await createQuestion.mutateAsync({ applicationId, input })
        setAdding(false)
        setFeedback('자기소개서 문항을 등록했습니다.')
      }}
    />}

    {questions.isPending && <p role="status">자기소개서 문항을 불러오는 중입니다.</p>}
    {questions.isError && <p role="alert" className="form-error">
      {getApiError(questions.error)?.message ?? '자기소개서 문항을 불러오지 못했습니다.'}
    </p>}
    {questions.isSuccess && questions.data.length === 0
      && <p className="empty-state">등록된 자기소개서가 없습니다.</p>}
    {questions.isSuccess && questions.data.length > 0 && <ol className="cover-letter-list">
      {questions.data.map((question) => <li key={question.id} className="cover-letter-card">
        {editingQuestionId === question.id ? <CoverLetterQuestionForm
          initialValues={questionInitialValues(question)}
          submitLabel="문항 수정"
          pending={updateQuestion.isPending}
          error={updateQuestion.error}
          onCancel={() => { updateQuestion.reset(); setEditingQuestionId(null) }}
          onSubmit={async (input) => {
            await updateQuestion.mutateAsync({ applicationId, questionId: question.id, input })
            setEditingQuestionId(null)
            setFeedback('자기소개서 문항을 수정했습니다.')
          }}
        /> : <>
          <div className="cover-letter-card-heading">
            <h3><span className="stage-sequence">{question.sequence}</span>자기소개서 문항</h3>
            <span className="muted">답변 제한 {question.characterLimit == null
              ? '20,000자' : `${formatCharacterCount(question.characterLimit)}자`}</span>
          </div>
          <p className="text-block cover-letter-question-content">{question.content || '문항 미입력'}</p>
          <div className="button-row">
            <button type="button" className="secondary" onClick={() => {
              clearMessages()
              updateQuestion.reset()
              setAdding(false)
              setEditingQuestionId(question.id)
            }}>문항 수정</button>
            <button type="button" className="danger" disabled={removeQuestion.isPending}
              onClick={() => deleteQuestion(question)}>문항 삭제</button>
          </div>
        </>}

        <div className="cover-letter-answer">
          <h4>현재 답변</h4>
          {editingAnswerId === question.id ? <CoverLetterAnswerForm
            initialValues={question.answer ? {
              content: question.answer.content, status: question.answer.status,
            } : undefined}
            characterLimit={question.characterLimit}
            pending={upsertAnswer.isPending}
            error={upsertAnswer.error}
            onCancel={() => { upsertAnswer.reset(); setEditingAnswerId(null) }}
            onSubmit={(input) => saveAnswer(question, input)}
          /> : question.answer ? <>
            <div className="answer-meta">
              <span className="status-badge">{answerStatusLabel[question.answer.status]}</span>
              <span>{formatCharacterCount(question.answer.characterCount)}자</span>
              {question.answer.submittedAt && <span>제출 완료 {displayDate(question.answer.submittedAt)}</span>}
            </div>
            <p className="text-block cover-letter-answer-content">{question.answer.content}</p>
            {question.answer.status === 'SUBMITTED'
              && <p className="field-help">제출 완료 후에도 답변을 수정할 수 있으며, 제출 완료 상태를 유지하면 제출 시각은 유지됩니다.</p>}
            <div className="button-row">
              <button type="button" onClick={() => {
                clearMessages()
                upsertAnswer.reset()
                setEditingAnswerId(question.id)
              }}>답변 수정</button>
              <button type="button" className="danger" disabled={removeAnswer.isPending}
                onClick={() => deleteAnswer(question)}>답변 삭제</button>
            </div>
          </> : <>
            <p className="empty-answer">저장된 답변이 없습니다.</p>
            <button type="button" onClick={() => {
              clearMessages()
              upsertAnswer.reset()
              setEditingAnswerId(question.id)
            }}>답변 작성</button>
          </>}
        </div>
      </li>)}
    </ol>}
    {feedback && <p role="status" className="success-message">{feedback}</p>}
    {actionError && <p role="alert" className="form-error">{actionError}</p>}
  </section>
}
