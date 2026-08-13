import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { useCreateApplicationMutation, useApplicationQuery, useDeleteApplicationMutation, useUpdateApplicationMutation } from '../features/applications/hooks'
import { applicationHalfOptions, applicationStatusOptions, employmentTypeOptions } from '../features/applications/labels'
import { rememberApplicationVisit } from '../features/applications/recent'
import type { ApplicationHalf, ApplicationStatus, EmploymentType } from '../features/applications/types'
import { CoverLetterAccordion } from '../features/application-documents/components/CoverLetterAccordion'
import { DocumentSectionEditor } from '../features/application-documents/components/DocumentSectionEditor'
import {
  createDocumentDraft,
  useApplicationDocumentQuery,
  useDeleteApplicationAssetMutation,
  useUpdateApplicationDocumentMutation,
  useUploadApplicationAssetMutation,
} from '../features/application-documents/hooks'
import type { ApplicationAsset, DocumentBlock, DocumentSectionKey } from '../features/application-documents/types'
import { documentSectionOrder, emptyDocumentContent, type ApplicationDocumentContent } from '../features/application-documents/types'
import { useCurrentUserQuery } from '../features/auth/hooks'
import { useJobPostingsQuery } from '../features/job-postings/hooks'
import { RecruitmentStagesSection } from '../features/recruitment-stages/components/RecruitmentStagesSection'

const currentYear = new Date().getFullYear()
const currentHalf: ApplicationHalf = new Date().getMonth() < 6 ? 'FIRST_HALF' : 'SECOND_HALF'
const DEFAULT_PAGE_TITLE = '제목 없음'

type PageMetadata = {
  title: string
  year: string
  half: ApplicationHalf | ''
  jobPostingId: string
  position: string
  employmentType: EmploymentType | ''
  status: ApplicationStatus | ''
  appliedAt: string
}

type PendingUpload = {
  file: File
  purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION'
  asset?: ApplicationAsset
}

type SavePhase = 'application' | 'assets' | 'document' | 'cleanup'

const savePhaseLabels: { key: SavePhase; label: string }[] = [
  { key: 'application', label: '지원 정보' },
  { key: 'assets', label: '첨부 파일' },
  { key: 'document', label: '문서 내용' },
  { key: 'cleanup', label: '정리' },
]

const initialMetadata = (): PageMetadata => ({ title: DEFAULT_PAGE_TITLE, year: String(currentYear), half: currentHalf, jobPostingId: '', position: '', employmentType: '', status: '', appliedAt: '' })

function toDateTimeLocal(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function toIso(value: string) {
  return value ? new Date(value).toISOString() : null
}

function replaceBlock(content: ApplicationDocumentContent, blockId: string, replacement: DocumentBlock) {
  const replace = (blocks: DocumentBlock[]): DocumentBlock[] => blocks.map((block) => {
    if (block.id === blockId) return replacement
    if (block.answerBlocks) return { ...block, answerBlocks: replace(block.answerBlocks) }
    return block
  })
  return {
    ...content,
    sections: Object.fromEntries(Object.entries(content.sections).map(([key, blocks]) => [key, replace(blocks)])) as ApplicationDocumentContent['sections'],
  }
}

function findBlock(blocks: DocumentBlock[], blockId: string): DocumentBlock | undefined {
  for (const block of blocks) {
    if (block.id === blockId) return block
    const nested = block.answerBlocks && findBlock(block.answerBlocks, blockId)
    if (nested) return nested
  }
  return undefined
}

function findDocumentBlock(content: ApplicationDocumentContent, blockId: string) {
  return Object.values(content.sections).map((blocks) => findBlock(blocks, blockId)).find(Boolean)
}

function assetIds(blocks: DocumentBlock[], result = new Set<string>()) {
  blocks.forEach((block) => {
    if (block.assetId) result.add(block.assetId)
    if (block.answerBlocks) assetIds(block.answerBlocks, result)
  })
  return result
}

function documentAssetIds(content: ApplicationDocumentContent) {
  return Object.values(content.sections).reduce((ids, blocks) => assetIds(blocks, ids), new Set<string>())
}

function revokePreviewUrls(blocks: DocumentBlock[]) {
  blocks.forEach((block) => {
    if (block.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(block.previewUrl)
    if (block.answerBlocks) revokePreviewUrls(block.answerBlocks)
  })
}

function revokeRemovedPreviewUrls(previous: DocumentBlock[], next: DocumentBlock[]) {
  previous.forEach((block) => {
    const replacement = findBlock(next, block.id)
    if (block.previewUrl?.startsWith('blob:') && block.previewUrl !== replacement?.previewUrl) URL.revokeObjectURL(block.previewUrl)
    if (block.answerBlocks) revokeRemovedPreviewUrls(block.answerBlocks, replacement?.answerBlocks ?? [])
  })
}

function firstParagraphText(blocks: DocumentBlock[]) {
  return blocks.find((block) => block.type === 'paragraph' && block.text?.trim())?.text?.trim() || null
}

function documentValidationError(content: ApplicationDocumentContent) {
  for (const block of content.sections.COVER_LETTER) {
    if (block.type !== 'cover_question') continue
    if (Array.from(block.question ?? '').length > 5_000) return '자기소개서 문항은 최대 5,000자까지 작성할 수 있습니다.'
    if (block.characterLimit !== undefined && (!Number.isInteger(block.characterLimit) || block.characterLimit < 1 || block.characterLimit > 20_000)) {
      return '자기소개서 글자 수 제한은 1자 이상 20,000자 이하여야 합니다.'
    }
    const answerLength = (block.answerBlocks ?? []).reduce((count, answer) => count + Array.from(answer.text ?? '').length, 0)
    if (answerLength > 20_000) return '자기소개서 답변은 최대 20,000자까지 작성할 수 있습니다.'
  }
  return null
}

export function ApplicationDocumentPage() {
  const { applicationId: routeApplicationId } = useParams<{ applicationId: string }>()
  const existingId = routeApplicationId && routeApplicationId !== 'new' ? routeApplicationId : ''
  const isNewRoute = !existingId
  const navigate = useNavigate()
  const application = useApplicationQuery(existingId)
  const document = useApplicationDocumentQuery(existingId)
  const createApplication = useCreateApplicationMutation()
  const updateApplication = useUpdateApplicationMutation()
  const deleteApplication = useDeleteApplicationMutation()
  const updateDocument = useUpdateApplicationDocumentMutation()
  const uploadAsset = useUploadApplicationAssetMutation()
  const deleteAsset = useDeleteApplicationAssetMutation()
  const currentUser = useCurrentUserQuery()
  const jobPostings = useJobPostingsQuery({ page: 0, size: 100, sort: 'updatedAt,desc' }, isNewRoute)
  const [metadata, setMetadata] = useState<PageMetadata>(initialMetadata)
  const [content, setContent] = useState<ApplicationDocumentContent>(() => emptyDocumentContent())
  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [savePhase, setSavePhase] = useState<SavePhase | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [createdApplicationId, setCreatedApplicationId] = useState('')
  const initializedApplicationId = useRef<string | null>(null)
  const initializedDocumentId = useRef<string | null>(null)
  const pendingUploads = useRef(new Map<string, PendingUpload>())
  const pendingAssetDeletes = useRef(new Set<string>())
  const pendingDrafts = useRef(new Map<DocumentSectionKey, string>())
  const latestContent = useRef(content)

  useEffect(() => {
    latestContent.current = content
  }, [content])

  useEffect(() => () => {
    Object.values(latestContent.current.sections).forEach(revokePreviewUrls)
  }, [])

  useEffect(() => {
    if (!application.data || initializedApplicationId.current === application.data.id) return
    initializedApplicationId.current = application.data.id
    setMetadata({
      title: application.data.pageTitle || application.data.temporaryTitle || application.data.companyNameSnapshot || DEFAULT_PAGE_TITLE,
      year: application.data.applicationYear ? String(application.data.applicationYear) : '',
      half: application.data.half ?? '',
      jobPostingId: application.data.jobPosting?.id ?? '',
      position: application.data.jobPosting?.position ?? application.data.positionSnapshot ?? '',
      employmentType: application.data.employmentType ?? '',
      status: application.data.status ?? '',
      appliedAt: toDateTimeLocal(application.data.appliedAt),
    })
  }, [application.data])

  useEffect(() => {
    if (application.data && currentUser.data) rememberApplicationVisit(currentUser.data.id, application.data)
  }, [application.data, currentUser.data])

  useEffect(() => {
    if (!existingId || !document.data || initializedDocumentId.current === existingId) return
    initializedDocumentId.current = existingId
    setContent(document.data.content ?? createDocumentDraft())
    setRevision(document.data.revision)
  }, [document.data, existingId])

  const upload = async (file: File, purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION') => {
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
    const block: DocumentBlock = { id: crypto.randomUUID(), type: purpose === 'INLINE_IMAGE' ? 'image' : 'file', assetName: file.name, contentType: file.type, previewUrl }
    pendingUploads.current.set(block.id, { file, purpose })
    return block
  }

  const uploadPendingAssets = async (applicationId: string, draft: ApplicationDocumentContent) => {
    let next = draft
    for (const [blockId, pending] of pendingUploads.current.entries()) {
      const currentBlock = findDocumentBlock(next, blockId)
      if (!currentBlock) {
        if (pending.asset) pendingAssetDeletes.current.add(pending.asset.id)
        pendingUploads.current.delete(blockId)
        continue
      }
      const asset = pending.asset ?? await uploadAsset.mutateAsync({ applicationId, file: pending.file, purpose: pending.purpose })
      pending.asset = asset
      const replacement: DocumentBlock = {
        ...currentBlock,
        type: pending.purpose === 'INLINE_IMAGE' ? 'image' : 'file',
        assetId: asset.id,
        assetName: asset.originalFileName,
        contentType: asset.contentType,
        previewUrl: undefined,
      }
      if (currentBlock.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(currentBlock.previewUrl)
      next = replaceBlock(next, blockId, replacement)
      setContent(next)
    }
    return next
  }

  const deleteRemovedAssets = async (applicationId: string) => {
    const failures: string[] = []
    for (const assetId of pendingAssetDeletes.current) {
      try {
        await deleteAsset.mutateAsync({ applicationId, assetId })
        pendingAssetDeletes.current.delete(assetId)
      } catch {
        failures.push(assetId)
      }
    }
    return failures
  }

  const contentWithPendingDrafts = () => {
    const sections = { ...content.sections }
    pendingDrafts.current.forEach((text, key) => {
      if (!text.trim()) return
      if (sections[key].some((block) => block.type === 'paragraph' && block.text === text)) return
      sections[key] = [...sections[key], { id: crypto.randomUUID(), type: 'paragraph', text }]
    })
    return { ...content, sections }
  }

  const save = async () => {
    setError(null)
    setFeedback(null)
    const title = metadata.title.trim() || DEFAULT_PAGE_TITLE
    if (title.length > 255) {
      setError('페이지 제목은 255자 이하여야 합니다.')
      return
    }
    const draftContent = contentWithPendingDrafts()
    const contentError = documentValidationError(draftContent)
    if (contentError) {
      setError(contentError)
      return
    }
    setSaving(true)
    try {
      setSavePhase('application')
      let applicationId = existingId || createdApplicationId
      let createdNow = false
      if (!applicationId) {
        const created = await createApplication.mutateAsync({
          jobPostingId: metadata.jobPostingId || null,
          temporaryTitle: title,
          pageTitle: title,
          ...(hasLinkedJobPosting ? {} : {
            companyNameSnapshot: firstParagraphText(draftContent.sections.COMPANY_NAME),
            positionSnapshot: metadata.position.trim() || null,
          }),
          applicationYear: metadata.year ? Number(metadata.year) : null,
          half: metadata.half || null,
          employmentType: metadata.employmentType || null,
          appliedAt: toIso(metadata.appliedAt),
          status: metadata.status || null,
          memo: null,
        })
        applicationId = created.id
        createdNow = true
        setCreatedApplicationId(applicationId)
      } else {
        await updateApplication.mutateAsync({ id: applicationId, input: {
          pageTitle: title,
          ...(hasLinkedJobPosting ? {} : {
            companyNameSnapshot: firstParagraphText(draftContent.sections.COMPANY_NAME),
            positionSnapshot: metadata.position.trim() || null,
          }),
          applicationYear: metadata.year ? Number(metadata.year) : null,
          half: metadata.half || null,
          employmentType: metadata.employmentType || null,
          appliedAt: toIso(metadata.appliedAt),
          status: metadata.status || null,
        } })
      }
      setSavePhase('assets')
      const savedContent = await uploadPendingAssets(applicationId, draftContent)
      setSavePhase('document')
      const savedDocument = await updateDocument.mutateAsync({ applicationId, content: savedContent, revision: createdNow ? 0 : revision })
      setContent(savedContent)
      setRevision(savedDocument.revision)
      pendingUploads.current.clear()
      pendingDrafts.current.clear()
      setSavePhase('cleanup')
      const failedDeletes = await deleteRemovedAssets(applicationId)
      if (failedDeletes.length > 0) {
        setError('문서 변경은 저장했지만 삭제한 파일 일부를 정리하지 못했습니다. 저장을 다시 시도해 주세요.')
        return
      }
      setFeedback('지원 기록이 저장되었습니다.')
      if (isNewRoute) navigate(`/applications/${applicationId}`, { replace: true })
    } catch (saveError) {
      const apiError = getApiError(saveError)
      setError(apiError?.message ?? '지원 기록 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setSaving(false)
      setSavePhase(null)
    }
  }

  const remove = async () => {
    if (!existingId || !window.confirm('이 지원 기록을 휴지통으로 이동할까요? 휴지통에서 복구할 수 있습니다.')) return
    setError(null)
    try {
      await deleteApplication.mutateAsync(existingId)
      navigate('/applications')
    } catch (deleteError) {
      setError(getApiError(deleteError)?.message ?? '지원 기록을 삭제하지 못했습니다.')
    }
  }

  const updateSection = (key: typeof documentSectionOrder[number]['key'], blocks: DocumentBlock[]) => {
    revokeRemovedPreviewUrls(content.sections[key], blocks)
    const next = { ...content, sections: { ...content.sections, [key]: blocks } }
    const previousIds = documentAssetIds(content)
    const nextIds = documentAssetIds(next)
    previousIds.forEach((assetId) => {
      if (!nextIds.has(assetId)) pendingAssetDeletes.current.add(assetId)
    })
    nextIds.forEach((assetId) => pendingAssetDeletes.current.delete(assetId))
    for (const [blockId, pending] of pendingUploads.current) {
      if (!findDocumentBlock(next, blockId)) {
        if (pending.asset) pendingAssetDeletes.current.add(pending.asset.id)
        pendingUploads.current.delete(blockId)
      }
    }
    setContent(next)
  }

  const updateDraft = (key: DocumentSectionKey, text: string) => {
    if (text) pendingDrafts.current.set(key, text)
    else pendingDrafts.current.delete(key)
  }

  const persistedApplicationId = existingId || createdApplicationId
  const selectedJobPosting = jobPostings.data?.content.find((posting) => posting.id === metadata.jobPostingId)
  const hasLinkedJobPosting = Boolean(existingId ? application.data?.jobPosting : metadata.jobPostingId)

  if (!isNewRoute && application.isLoading) return <section className="document-page"><p>지원 기록을 불러오는 중입니다.</p></section>
  if (!isNewRoute && (application.isError || !application.data)) return <section className="document-page"><p role="alert">지원 기록을 찾을 수 없습니다.</p><Link to="/applications">지원 기록 목록으로</Link></section>

  const savePhaseIndex = savePhase ? savePhaseLabels.findIndex((phase) => phase.key === savePhase) : -1

  return <section className="document-page">
    <div className="document-page-topbar"><Link to="/applications">← 지원 기록</Link><div className="document-page-actions">{existingId && <button type="button" className="danger" disabled={saving || deleteApplication.isPending} onClick={() => void remove()}>삭제</button>}<button type="button" disabled={saving || deleteApplication.isPending} onClick={() => void save()}>{saving ? '저장 중…' : '저장'}</button></div></div>
    {saving && <ol className="document-save-steps" aria-label="저장 진행">
      {savePhaseLabels.map((phase, index) => <li key={phase.key} className={index < savePhaseIndex ? 'completed' : index === savePhaseIndex ? 'current' : ''}>
        <span aria-hidden="true">{index < savePhaseIndex ? '✓' : index + 1}</span>{phase.label}
      </li>)}
    </ol>}
    <header className="document-page-header">
      <label className="document-page-title-field"><span>페이지 제목</span><input className="document-page-title" aria-label="페이지 제목" placeholder={DEFAULT_PAGE_TITLE} value={metadata.title} onChange={(event) => setMetadata({ ...metadata, title: event.target.value })} /></label>
      <div className="document-page-meta">
        <label>년도<select aria-label="지원 년도" value={metadata.year} onChange={(event) => setMetadata({ ...metadata, year: event.target.value })}><option value="">미분류</option>{Array.from({ length: 31 }, (_, index) => currentYear + 5 - index).map((year) => <option key={year} value={year}>{year}년</option>)}</select></label>
        <label>반기<select aria-label="지원 반기" value={metadata.half} onChange={(event) => setMetadata({ ...metadata, half: event.target.value as ApplicationHalf | '' })}><option value="">미분류</option>{applicationHalfOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        {isNewRoute && <label>연결 채용공고<select aria-label="연결 채용공고" value={metadata.jobPostingId} onChange={(event) => {
          const nextId = event.target.value
          const nextPosting = jobPostings.data?.content.find((posting) => posting.id === nextId)
          setMetadata((current) => ({ ...current, jobPostingId: nextId, position: nextPosting?.position ?? current.position }))
        }}><option value="">연결하지 않음</option>{jobPostings.data?.content.map((posting) => <option key={posting.id} value={posting.id}>{posting.companyName} · {posting.title || '공고명 미입력'}</option>)}</select></label>}
        <label>직무<input aria-label="지원 직무" maxLength={200} disabled={hasLinkedJobPosting} value={selectedJobPosting?.position ?? metadata.position} onChange={(event) => setMetadata({ ...metadata, position: event.target.value })} /></label>
        <label>고용 형태<select aria-label="고용 형태" value={metadata.employmentType} onChange={(event) => setMetadata({ ...metadata, employmentType: event.target.value as EmploymentType | '' })}><option value="">미분류</option>{employmentTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>상태<select aria-label="지원 상태" value={metadata.status} onChange={(event) => setMetadata({ ...metadata, status: event.target.value as ApplicationStatus | '' })}><option value="">미분류</option>{applicationStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>지원일<input aria-label="지원일" type="datetime-local" value={metadata.appliedAt} onChange={(event) => setMetadata({ ...metadata, appliedAt: event.target.value })} /></label>
      </div>
    </header>

    <div className="document-page-sections">
      {documentSectionOrder.map(({ key, label }, index) => <section className="document-page-section" key={key}>
        <h2>{index + 1}. {label}</h2>
        {key === 'COVER_LETTER'
          ? <CoverLetterAccordion blocks={content.sections[key]} applicationId={persistedApplicationId || undefined} onChange={(blocks) => updateSection(key, blocks)} onUpload={upload} />
          : <>{key === 'RECRUITMENT_STAGE' && (persistedApplicationId
            ? <RecruitmentStagesSection applicationId={persistedApplicationId} embedded />
            : <p className="field-help">지원 기록을 먼저 저장한 뒤 전형 단계의 일정과 상태를 관리할 수 있습니다.</p>)}<DocumentSectionEditor sectionLabel={label} blocks={content.sections[key]} applicationId={persistedApplicationId || undefined} onChange={(blocks) => updateSection(key, blocks)} onUpload={upload} onDraftTextChange={(text) => updateDraft(key, text)} /></>}
      </section>)}
    </div>
    {error && <p className="form-error document-feedback" role="alert">{error}</p>}
    {feedback && <p className="success-message document-feedback" role="status">{feedback}</p>}
    <button type="button" className="document-bottom-save" disabled={saving} onClick={() => void save()}>{saving ? '저장 중…' : '저장'}</button>
  </section>
}
