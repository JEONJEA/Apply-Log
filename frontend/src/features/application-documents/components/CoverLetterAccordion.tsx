import { useState } from 'react'
import { DocumentSectionEditor } from './DocumentSectionEditor'
import type { DocumentBlock } from '../types'

interface Props {
  blocks: DocumentBlock[]
  applicationId?: string
  onChange: (blocks: DocumentBlock[]) => void
  onUpload: (file: File, purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION') => Promise<DocumentBlock>
}

function answerLength(blocks: DocumentBlock[]) {
  return blocks.reduce((length, block) => length + Array.from(block.text ?? '').length, 0)
}

function newQuestion(): DocumentBlock {
  return { id: crypto.randomUUID(), type: 'cover_question', question: '', answerBlocks: [], collapsed: false }
}

export function CoverLetterAccordion({ blocks, applicationId, onChange, onUpload }: Props) {
  const [openIds, setOpenIds] = useState<Set<string>>(
    () => new Set(blocks.filter((block) => block.collapsed !== true).map((block) => block.id)),
  )

  const updateQuestion = (id: string, patch: Partial<DocumentBlock>) => {
    onChange(blocks.map((block) => block.id === id ? { ...block, ...patch } : block))
  }

  const toggle = (id: string, open: boolean) => {
    setOpenIds((current) => {
      const next = new Set(current)
      if (open) next.add(id)
      else next.delete(id)
      return next
    })
    onChange(blocks.map((block) => block.id === id ? { ...block, collapsed: !open } : block))
  }

  const changeAnswerStatus = (block: DocumentBlock, status: 'DRAFT' | 'SUBMITTED') => {
    const current = block.answerStatus ?? 'DRAFT'
    if (status === current) return
    if (status === 'SUBMITTED' && !window.confirm('자기소개서를 제출 완료로 표시할까요?')) return
    updateQuestion(block.id, {
      answerStatus: status,
      submittedAt: status === 'SUBMITTED' ? new Date().toISOString() : undefined,
    })
  }

  return <div className="cover-letter-accordion-list">
    {blocks.length === 0 && <div className="cover-letter-empty-help"><strong>자기소개서 문항을 추가해 주세요.</strong><span>문항은 접었다 펼치면서 답변을 정리할 수 있습니다.</span></div>}
    {blocks.map((block, index) => {
      const answerBlocks = block.answerBlocks ?? []
      const open = openIds.has(block.id)
      const question = block.question?.trim() || `문항 ${index + 1}`
      const count = answerLength(answerBlocks)
      const answerStatus = block.answerStatus ?? 'DRAFT'
      const overRecommendation = block.characterLimit !== undefined && count > block.characterLimit
      const overSystemLimit = count > 20_000
      return <details className="cover-letter-accordion" key={block.id} open={open} onToggle={(event) => toggle(block.id, event.currentTarget.open)}>
        <summary>
          <span className="cover-letter-summary-title"><span className="cover-letter-chevron" aria-hidden="true">{open ? '▾' : '▸'}</span><span>{question}</span></span>
          <small>{answerStatus === 'SUBMITTED' ? '제출 완료 · ' : '임시 저장 · '}{count}자{block.characterLimit ? ` / ${block.characterLimit}자` : ''}</small>
        </summary>
        <div className="cover-letter-accordion-body">
          <label>문항<textarea aria-label={`자기소개서 ${index + 1} 문항`} value={block.question ?? ''}
            onChange={(event) => updateQuestion(block.id, { question: event.target.value })} /></label>
          <div className="cover-letter-answer-field">
            <div className="cover-letter-answer-label">답변</div>
            <div className="cover-letter-answer-editor">
              <DocumentSectionEditor
                sectionLabel={`자기소개서 ${index + 1} 답변`}
                blocks={answerBlocks}
                applicationId={applicationId}
                onChange={(answer) => updateQuestion(block.id, { answerBlocks: answer })}
                onUpload={onUpload}
              />
            </div>
          </div>
          {overRecommendation && <p className="field-error" role="status">권장 글자 수를 {count - block.characterLimit!}자 초과했지만 저장할 수 있습니다.</p>}
          {overSystemLimit && <p className="field-error" role="alert">답변은 최대 20,000자까지 작성할 수 있습니다.</p>}
          <label>글자 수 제한<input type="number" min="1" max="20000" value={block.characterLimit ?? ''}
            onChange={(event) => updateQuestion(block.id, { characterLimit: event.target.value ? Number(event.target.value) : undefined })} /></label>
          <label>답변 상태<select aria-label={`자기소개서 ${index + 1} 답변 상태`} value={answerStatus} onChange={(event) => changeAnswerStatus(block, event.target.value as 'DRAFT' | 'SUBMITTED')}>
            <option value="DRAFT">임시 저장</option><option value="SUBMITTED">제출 완료</option>
          </select></label>
          {block.submittedAt && <p className="field-help">제출 완료 {new Date(block.submittedAt).toLocaleString('ko-KR')}</p>}
          <button type="button" className="secondary" onClick={() => onChange(blocks.filter((item) => item.id !== block.id))}>문항 삭제</button>
        </div>
      </details>
    })}
    <button type="button" className="secondary cover-letter-add" onClick={() => {
      const question = newQuestion()
      onChange([...blocks, question])
      setOpenIds((current) => new Set(current).add(question.id))
    }}>＋ 자기소개서 문항 추가</button>
  </div>
}
