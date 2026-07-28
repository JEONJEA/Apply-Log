import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { WorkspaceSection } from '../features/application-workspace/components/WorkspaceSection'
import { DraftFileQueue, type DraftQueuedFile } from '../features/application-workspace/components/DraftFileQueue'
import { createApplication } from '../features/applications/api'
import { applicationHalfOptions, applicationStatusOptions, employmentTypeOptions } from '../features/applications/labels'
import type { ApplicationHalf, ApplicationStatus, EmploymentType } from '../features/applications/types'
import { createCompany } from '../features/companies/api'
import { useCompaniesQuery } from '../features/companies/hooks'
import { createCoverLetterQuestion, upsertCoverLetterAnswer } from '../features/cover-letters/api'
import type { AnswerStatus } from '../features/cover-letters/types'
import { uploadJobPostingAttachment } from '../features/job-posting-attachments/api'
import { createJobPosting } from '../features/job-postings/api'
import { useJobPostingsQuery } from '../features/job-postings/hooks'
import { createRecruitmentStage } from '../features/recruitment-stages/api'
import type { StageStatus } from '../features/recruitment-stages/types'
import { uploadSubmissionFile } from '../features/submission-files/api'
import type { SubmissionFileType } from '../features/submission-files/types'

type StageDraft = { id: string; name: string; status: StageStatus; scheduledAt: string; completedAt: string; memo: string }
type CoverDraft = { id: string; question: string; characterLimit: string; answer: string; answerStatus: AnswerStatus }
const newStage = (): StageDraft => ({ id: crypto.randomUUID(), name: '', status: 'PENDING', scheduledAt: '', completedAt: '', memo: '' })
const newCover = (): CoverDraft => ({ id: crypto.randomUUID(), question: '', characterLimit: '', answer: '', answerStatus: 'DRAFT' })
const iso = (value: string) => value ? new Date(value).toISOString() : null
const nextYear = new Date().getFullYear() + 1
const applicationYearOptions = Array.from({ length: nextYear - 1999 }, (_, index) => nextYear - index)

export function ApplicationCreatePage() {
  const navigate = useNavigate()
  const [companyMode, setCompanyMode] = useState<'new' | 'existing'>('new')
  const [companyId, setCompanyId] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [companyMemo, setCompanyMemo] = useState('')
  const [temporaryTitle, setTemporaryTitle] = useState('')
  const [postingMode, setPostingMode] = useState<'new' | 'existing'>('new')
  const [jobPostingId, setJobPostingId] = useState('')
  const [posting, setPosting] = useState({ title: '', position: '', start: '', deadline: '', sourceUrl: '', originalContent: '' })
  const [application, setApplication] = useState({ year: '', half: '', employmentType: '', appliedAt: '', status: '', memo: '' })
  const [stages, setStages] = useState<StageDraft[]>([newStage()])
  const [covers, setCovers] = useState<CoverDraft[]>([newCover()])
  const [submissionFiles, setSubmissionFiles] = useState<DraftQueuedFile[]>([])
  const [postingFiles, setPostingFiles] = useState<DraftQueuedFile[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [savedApplicationId, setSavedApplicationId] = useState('')
  const companies = useCompaniesQuery({ page: 0, size: 100, sort: 'name,asc' })
  const postings = useJobPostingsQuery({ companyId, page: 0, size: 100, sort: 'updatedAt,desc' }, companyMode === 'existing' && Boolean(companyId))

  const updateStage = (id: string, patch: Partial<StageDraft>) => setStages((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item))
  const updateCover = (id: string, patch: Partial<CoverDraft>) => setCovers((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item))

  const save = async () => {
    setError(null); setFeedback(null)
    const hasCompany = companyMode === 'new' ? Boolean(companyName.trim()) : Boolean(companyId)
    if (!hasCompany && !temporaryTitle.trim()) { setError('기업명을 입력하거나 임시 기록 제목을 입력해 주세요.'); return }
    const year = application.year.trim()
    if (year && !/^\d{4}$/.test(year)) {
      setError('지원 연도를 목록에서 선택해 주세요.')
      return
    }
    if (temporaryTitle.trim().length > 255) { setError('임시 기록 제목은 255자 이하여야 합니다.'); return }
    if (companyMode === 'new' && companyName.trim().length > 200) { setError('기업명은 200자 이하여야 합니다.'); return }
    if (companyMode === 'new' && companyMemo.trim().length > 2000) { setError('기업 메모는 2000자 이하여야 합니다.'); return }
    if (postingMode === 'new' && posting.title.trim().length > 255) { setError('공고명은 255자 이하여야 합니다.'); return }
    if (postingMode === 'new' && posting.position.trim().length > 200) { setError('지원 직무는 200자 이하여야 합니다.'); return }
    if (postingMode === 'new' && posting.sourceUrl.trim()) {
      try {
        const url = new URL(posting.sourceUrl.trim())
        if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) throw new Error()
      } catch { setError('공고 URL은 올바른 HTTP 또는 HTTPS URL이어야 합니다.'); return }
      if (posting.sourceUrl.trim().length > 2048) { setError('공고 URL은 2048자 이하여야 합니다.'); return }
    }
    if (postingMode === 'new' && posting.start && posting.deadline && new Date(posting.start) >= new Date(posting.deadline)) {
      setError('모집 시작 일시는 마감 일시보다 빨라야 합니다.')
      return
    }
    setSaving(true)
    try {
      let resolvedPostingId: string | null = null
      if (hasCompany) {
        const resolvedCompanyId = companyMode === 'existing' ? companyId : (await createCompany({ name: companyName.trim(), memo: companyMemo.trim() || null })).id
        resolvedPostingId = postingMode === 'existing' && jobPostingId ? jobPostingId : (await createJobPosting({
          companyId: resolvedCompanyId, title: posting.title.trim() || null, position: posting.position.trim() || null,
          recruitmentStartAt: iso(posting.start), recruitmentDeadlineAt: iso(posting.deadline),
          sourceUrl: posting.sourceUrl.trim() || null, originalContent: posting.originalContent.trim() || null,
        })).id
      }
      const created = await createApplication({
        jobPostingId: resolvedPostingId, temporaryTitle: temporaryTitle.trim() || null,
        applicationYear: year ? Number(year) : null,
        half: (application.half || null) as ApplicationHalf | null,
        employmentType: (application.employmentType || null) as EmploymentType | null,
        appliedAt: iso(application.appliedAt), status: (application.status || null) as ApplicationStatus | null,
        memo: application.memo.trim() || null,
      })
      setSavedApplicationId(created.id)
      const failures: string[] = []
      for (const queued of postingFiles) {
        if (!resolvedPostingId) { failures.push(`채용공고 원본 파일 '${queued.file.name}' 업로드 실패: 기업 정보가 필요합니다.`); continue }
        try { await uploadJobPostingAttachment({ jobPostingId: resolvedPostingId, file: queued.file,
          attachmentType: queued.file.type === 'application/pdf' ? 'PDF' : 'SCREENSHOT', description: queued.description?.trim() || null }) }
        catch (uploadError) { failures.push(`채용공고 원본 파일 '${queued.file.name}' 업로드 실패: ${getApiError(uploadError)?.message ?? '요청을 완료하지 못했습니다.'}`) }
      }
      for (const [index, stage] of stages.entries()) {
        if (!stage.name.trim()) continue
        try { await createRecruitmentStage({ applicationId: created.id, input: { name: stage.name.trim(), sequence: index + 1,
          scheduledAt: iso(stage.scheduledAt), completedAt: iso(stage.completedAt), status: stage.status, memo: stage.memo.trim() || null } }) }
        catch { failures.push(`전형 ${index + 1}`) }
      }
      for (const [index, cover] of covers.entries()) {
        if (!cover.question.trim() && !cover.answer.trim()) continue
        try {
          const question = await createCoverLetterQuestion({ applicationId: created.id, input: {
            content: cover.question.trim(), sequence: index + 1,
            characterLimit: cover.characterLimit ? Number(cover.characterLimit) : null,
          } })
          if (cover.answer.trim()) await upsertCoverLetterAnswer({ applicationId: created.id, questionId: question.id,
            input: { content: cover.answer, status: cover.answerStatus } })
        } catch { failures.push(`자기소개서 ${index + 1}`) }
      }
      for (const queued of submissionFiles) {
        try { await uploadSubmissionFile({ applicationId: created.id, file: queued.file, fileType: 'OTHER' as SubmissionFileType, description: null }) }
        catch { failures.push(`제출 파일 ${queued.file.name}`) }
      }
      if (failures.length) {
        setFeedback(`기본 지원 기록과 성공한 항목은 저장되었습니다. 저장 실패: ${failures.join(', ')}`)
      } else navigate(`/applications/${created.id}`, { state: { successMessage: '지원 기록이 저장되었습니다.' } })
    } catch (saveError) {
      const apiError = getApiError(saveError)
      const reasons = apiError?.fieldErrors?.map(({ reason }) => reason).filter(Boolean) ?? []
      setError(reasons.length ? reasons.join(' ') : apiError?.message ?? '지원 기록 저장에 실패했습니다.')
    } finally { setSaving(false) }
  }

  return <section className="workspace-page application-workspace">
    <Link to="/applications">← 지원 현황</Link>
    <header className="page-heading"><div><h1>새 지원 기록</h1><p>원하는 섹션부터 입력하세요. 비어 있는 선택 항목은 저장할 때 건너뜁니다.</p></div></header>

    <WorkspaceSection title="기업 정보" open>
      <label>임시 기록 제목<input aria-label="임시 기록 제목" value={temporaryTitle} onChange={(e) => setTemporaryTitle(e.target.value)} /></label>
      <p className="field-help">기업을 아직 모르면 임시 기록 제목만으로 저장할 수 있습니다.</p>
      <div className="mode-switch"><button type="button" className={companyMode === 'new' ? '' : 'secondary'} onClick={() => setCompanyMode('new')}>새 기업</button>
        <button type="button" className={companyMode === 'existing' ? '' : 'secondary'} onClick={() => setCompanyMode('existing')}>기존 기업</button></div>
      {companyMode === 'new' ? <div className="domain-form"><label>기업명<input aria-label="기업명" value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></label>
        <label>기업 메모<textarea aria-label="기업 메모" value={companyMemo} onChange={(e) => setCompanyMemo(e.target.value)} /></label></div>
        : <label>기업 선택<select aria-label="기업" value={companyId} onChange={(e) => { setCompanyId(e.target.value); setJobPostingId('') }}><option value="">선택</option>
          {companies.data?.content.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    </WorkspaceSection>

    <WorkspaceSection title="채용공고 정보" open>
      <div className="mode-switch"><button type="button" className={postingMode === 'new' ? '' : 'secondary'} onClick={() => setPostingMode('new')}>새 공고 내용</button>
        <button type="button" className={postingMode === 'existing' ? '' : 'secondary'} onClick={() => setPostingMode('existing')}>기존 공고</button></div>
      {postingMode === 'existing' ? <label>채용공고 선택<select aria-label="채용공고" value={jobPostingId} onChange={(e) => setJobPostingId(e.target.value)}><option value="">선택</option>
        {postings.data?.content.map((item) => <option key={item.id} value={item.id}>{item.title || '공고명 미입력'} · {item.position || '직무 미입력'}</option>)}</select></label>
        : <div className="domain-form"><label>공고명<input aria-label="공고명" value={posting.title} onChange={(e) => setPosting({ ...posting, title: e.target.value })} /></label>
          <label>지원 직무<input aria-label="지원 직무" value={posting.position} onChange={(e) => setPosting({ ...posting, position: e.target.value })} /></label>
          <label>모집 시작일<input aria-label="모집 시작일" type="datetime-local" value={posting.start} onChange={(e) => setPosting({ ...posting, start: e.target.value })} /></label>
          <label>마감일<input aria-label="마감일" type="datetime-local" value={posting.deadline} onChange={(e) => setPosting({ ...posting, deadline: e.target.value })} /></label>
          <label>공고 URL<input aria-label="공고 URL" type="url" value={posting.sourceUrl} onChange={(e) => setPosting({ ...posting, sourceUrl: e.target.value })} /></label></div>}
    </WorkspaceSection>

    <WorkspaceSection title="채용공고 원본" open>
      {postingMode === 'new' ? <div className="job-posting-source-part"><h3>채용공고 원본 텍스트</h3><label className="source-text-label"><span className="visually-hidden">채용공고 원본 텍스트</span>
        <textarea aria-label="채용공고 원본 텍스트" rows={12} placeholder="채용공고의 주요 내용이나 JD를 입력하거나 붙여넣으세요."
          value={posting.originalContent} onChange={(e) => setPosting({ ...posting, originalContent: e.target.value })} /></label></div>
        : <p className="field-help">선택한 기존 공고의 원본 텍스트는 변경하지 않고, 아래에서 원본 파일을 추가할 수 있습니다.</p>}
      <div className="job-posting-source-part"><h3>채용공고 원본 파일</h3><DraftFileQueue label="원본 파일 추가" accept=".pdf,.png,.jpg,.jpeg,.webp"
        files={postingFiles} onChange={setPostingFiles} pasteImages previewFiles descriptions /></div>
    </WorkspaceSection>

    <WorkspaceSection title="지원 정보" open><div className="domain-form draft-grid">
      <label>지원 연도<select aria-label="지원 연도" value={application.year} onChange={(e) => setApplication({ ...application, year: e.target.value })}>
        <option value="">미입력</option>{applicationYearOptions.map((year) => <option key={year} value={year}>{year}년</option>)}
      </select></label>
      <label>반기<select aria-label="반기" value={application.half} onChange={(e) => setApplication({ ...application, half: e.target.value })}><option value="">미입력</option>{applicationHalfOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <label>고용 형태<select aria-label="고용 형태" value={application.employmentType} onChange={(e) => setApplication({ ...application, employmentType: e.target.value })}><option value="">미입력</option>{employmentTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <label>지원일<input aria-label="지원일" type="datetime-local" value={application.appliedAt} onChange={(e) => setApplication({ ...application, appliedAt: e.target.value })} /></label>
      <label>결과<select aria-label="결과" value={application.status} onChange={(e) => setApplication({ ...application, status: e.target.value })}><option value="">미입력</option>{applicationStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <label>메모<textarea aria-label="메모" value={application.memo} onChange={(e) => setApplication({ ...application, memo: e.target.value })} /></label>
    </div></WorkspaceSection>

    <WorkspaceSection title="전형 절차" open>{stages.map((stage, index) => <div className="domain-form draft-item" key={stage.id}><h3>전형 {index + 1}</h3>
      <label>단계명<input aria-label={`전형 ${index + 1} 단계명`} value={stage.name} onChange={(e) => updateStage(stage.id, { name: e.target.value })} /></label>
      <label>상태<select aria-label={`전형 ${index + 1} 상태`} value={stage.status} onChange={(e) => updateStage(stage.id, { status: e.target.value as StageStatus })}><option value="PENDING">예정</option><option value="IN_PROGRESS">진행 중</option><option value="PASSED">통과</option><option value="FAILED">탈락</option><option value="SKIPPED">건너뜀</option></select></label>
      <label>예정 일시<input type="datetime-local" value={stage.scheduledAt} onChange={(e) => updateStage(stage.id, { scheduledAt: e.target.value })} /></label>
      <label>메모<textarea value={stage.memo} onChange={(e) => updateStage(stage.id, { memo: e.target.value })} /></label>
      {stages.length > 1 && <button type="button" className="secondary" onClick={() => setStages((items) => items.filter((item) => item.id !== stage.id))}>전형 삭제</button>}</div>)}
      <button type="button" className="secondary" onClick={() => setStages((items) => [...items, newStage()])}>전형 추가</button>
    </WorkspaceSection>

    <WorkspaceSection title="자기소개서" open>{covers.map((cover, index) => <div className="domain-form draft-item" key={cover.id}><h3>문항 {index + 1}</h3>
      <label>자기소개서 문항<textarea aria-label={`자기소개서 ${index + 1} 문항`} value={cover.question} onChange={(e) => updateCover(cover.id, { question: e.target.value })} /></label>
      <label>권장 글자 수<input type="number" value={cover.characterLimit} onChange={(e) => updateCover(cover.id, { characterLimit: e.target.value })} /></label>
      <label>자기소개서 답변<textarea aria-label={`자기소개서 ${index + 1} 답변`} value={cover.answer} onChange={(e) => updateCover(cover.id, { answer: e.target.value })} /></label>
      {covers.length > 1 && <button type="button" className="secondary" onClick={() => setCovers((items) => items.filter((item) => item.id !== cover.id))}>문항 삭제</button>}</div>)}
      <button type="button" className="secondary" onClick={() => setCovers((items) => [...items, newCover()])}>문항 추가</button>
    </WorkspaceSection>

    <WorkspaceSection title="제출 파일" open><DraftFileQueue label="제출 파일 추가" accept=".pdf,.doc,.docx,.hwp,.hwpx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg" files={submissionFiles} onChange={setSubmissionFiles} /></WorkspaceSection>

    {error && <p role="alert" className="form-error workspace-feedback">{error}</p>}
    {feedback && <p role="status" className="success-message workspace-feedback">{feedback}</p>}
    <div className="workspace-complete-actions"><button type="button" disabled={saving} onClick={save}>{saving ? '입력한 항목 저장 중…' : '입력한 항목 저장'}</button>
      {savedApplicationId && <button type="button" className="secondary" onClick={() => navigate(`/applications/${savedApplicationId}`)}>저장된 상세 보기</button>}</div>
  </section>
}
