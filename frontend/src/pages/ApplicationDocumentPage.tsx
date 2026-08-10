import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiError } from '../api/errors'
import { useCreateApplicationMutation, useApplicationQuery, useDeleteApplicationMutation, useUpdateApplicationMutation } from '../features/applications/hooks'
import { applicationHalfOptions, applicationStatusOptions } from '../features/applications/labels'
import type { ApplicationHalf, ApplicationStatus } from '../features/applications/types'
import { CoverLetterAccordion } from '../features/application-documents/components/CoverLetterAccordion'
import { DocumentSectionEditor } from '../features/application-documents/components/DocumentSectionEditor'
import {
  createDocumentDraft,
  useApplicationDocumentQuery,
  useDeleteApplicationAssetMutation,
  useUpdateApplicationDocumentMutation,
  useUploadApplicationAssetMutation,
} from '../features/application-documents/hooks'
import type { DocumentBlock, DocumentSectionKey } from '../features/application-documents/types'
import { documentSectionOrder, emptyDocumentContent, type ApplicationDocumentContent } from '../features/application-documents/types'

const currentYear = new Date().getFullYear()
const currentHalf: ApplicationHalf = new Date().getMonth() < 6 ? 'FIRST_HALF' : 'SECOND_HALF'
const DEFAULT_PAGE_TITLE = '제목 없음'

type PageMetadata = {
  title: string
  year: string
  half: ApplicationHalf | ''
  status: ApplicationStatus | ''
  appliedAt: string
}

const initialMetadata = (): PageMetadata => ({ title: DEFAULT_PAGE_TITLE, year: String(currentYear), half: currentHalf, status: '', appliedAt: '' })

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

function assetIds(blocks: DocumentBlock[], result = new Set<string>()) {
  blocks.forEach((block) => {
    if (block.assetId) result.add(block.assetId)
    if (block.answerBlocks) assetIds(block.answerBlocks, result)
  })
  return result
}

function firstParagraphText(blocks: DocumentBlock[]) {
  return blocks.find((block) => block.type === 'paragraph' && block.text?.trim())?.text?.trim() || null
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
  const [metadata, setMetadata] = useState<PageMetadata>(initialMetadata)
  const [content, setContent] = useState<ApplicationDocumentContent>(() => emptyDocumentContent())
  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [createdApplicationId, setCreatedApplicationId] = useState('')
  const initializedApplicationId = useRef<string | null>(null)
  const initializedDocumentId = useRef<string | null>(null)
  const pendingUploads = useRef(new Map<string, { file: File; purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION' }>())
  const pendingDrafts = useRef(new Map<DocumentSectionKey, string>())

  useEffect(() => {
    if (!application.data || initializedApplicationId.current === application.data.id) return
    initializedApplicationId.current = application.data.id
    setMetadata({
      title: application.data.pageTitle || application.data.temporaryTitle || application.data.companyNameSnapshot || DEFAULT_PAGE_TITLE,
      year: application.data.applicationYear ? String(application.data.applicationYear) : '',
      half: application.data.half ?? '',
      status: application.data.status ?? '',
      appliedAt: toDateTimeLocal(application.data.appliedAt),
    })
  }, [application.data])

  useEffect(() => {
    if (!existingId || !document.data || initializedDocumentId.current === existingId) return
    initializedDocumentId.current = existingId
    setContent(document.data.content ?? createDocumentDraft())
    setRevision(document.data.revision)
  }, [document.data, existingId])

  const upload = async (file: File, purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION') => {
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
    if (!existingId && !createdApplicationId) {
      const block: DocumentBlock = { id: crypto.randomUUID(), type: file.type.startsWith('image/') ? 'image' : 'file', assetName: file.name, contentType: file.type, previewUrl }
      pendingUploads.current.set(block.id, { file, purpose })
      return block
    }
    const asset = await uploadAsset.mutateAsync({ applicationId: existingId || createdApplicationId, file, purpose })
    return { id: crypto.randomUUID(), type: purpose === 'INLINE_IMAGE' ? 'image' : 'file', assetId: asset.id, assetName: asset.originalFileName, contentType: asset.contentType, previewUrl } satisfies DocumentBlock
  }

  const uploadPendingAssets = async (applicationId: string, draft: ApplicationDocumentContent) => {
    let next = draft
    for (const [blockId, pending] of pendingUploads.current.entries()) {
      const asset = await uploadAsset.mutateAsync({ applicationId, file: pending.file, purpose: pending.purpose })
      const currentBlock = Object.values(next.sections).flatMap((blocks) => blocks).find((block) => block.id === blockId)
      const previewUrl = pending.purpose === 'INLINE_IMAGE' ? currentBlock?.previewUrl : undefined
      next = replaceBlock(next, blockId, { ...currentBlock, id: blockId, type: pending.purpose === 'INLINE_IMAGE' ? 'image' : 'file', assetId: asset.id, assetName: asset.originalFileName, contentType: asset.contentType, previewUrl })
    }
    pendingUploads.current.clear()
    return next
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
    setSaving(true)
    try {
      const draftContent = contentWithPendingDrafts()
      let applicationId = existingId || createdApplicationId
      let createdNow = false
      if (!applicationId) {
        const created = await createApplication.mutateAsync({
          jobPostingId: null,
          temporaryTitle: title,
          pageTitle: title,
          companyNameSnapshot: firstParagraphText(draftContent.sections.COMPANY_NAME),
          applicationYear: metadata.year ? Number(metadata.year) : null,
          half: metadata.half || null,
          employmentType: null,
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
          companyNameSnapshot: firstParagraphText(draftContent.sections.COMPANY_NAME),
          applicationYear: metadata.year ? Number(metadata.year) : null,
          half: metadata.half || null,
          appliedAt: toIso(metadata.appliedAt),
          status: metadata.status || null,
        } })
      }
      const savedContent = await uploadPendingAssets(applicationId, draftContent)
      const savedDocument = await updateDocument.mutateAsync({ applicationId, content: savedContent, revision: createdNow ? 0 : revision })
      setContent(savedContent)
      setRevision(savedDocument.revision)
      pendingDrafts.current.clear()
      setFeedback('지원 기록이 저장되었습니다.')
      if (isNewRoute) navigate(`/applications/${applicationId}`, { replace: true })
    } catch (saveError) {
      const apiError = getApiError(saveError)
      setError(apiError?.message ?? '지원 기록 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setSaving(false)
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
    const removedAssets = [...assetIds(content.sections[key])].filter((assetId) => !assetIds(blocks).has(assetId))
    setContent({ ...content, sections: { ...content.sections, [key]: blocks } })
    const applicationId = existingId || createdApplicationId
    removedAssets.forEach((assetId) => {
      if (!applicationId) return
      deleteAsset.mutate({ applicationId, assetId }, { onError: () => setError('삭제한 파일을 정리하지 못했습니다. 다시 저장해 주세요.') })
    })
  }

  const updateDraft = (key: DocumentSectionKey, text: string) => {
    if (text) pendingDrafts.current.set(key, text)
    else pendingDrafts.current.delete(key)
  }

  if (!isNewRoute && application.isLoading) return <section className="document-page"><p>지원 기록을 불러오는 중입니다.</p></section>
  if (!isNewRoute && (application.isError || !application.data)) return <section className="document-page"><p role="alert">지원 기록을 찾을 수 없습니다.</p><Link to="/applications">지원 기록 목록으로</Link></section>

  return <section className="document-page">
    <div className="document-page-topbar"><Link to="/applications">← 지원 기록</Link><div className="document-page-actions">{existingId && <button type="button" className="danger" disabled={saving || deleteApplication.isPending} onClick={() => void remove()}>삭제</button>}<button type="button" disabled={saving || deleteApplication.isPending} onClick={() => void save()}>{saving ? '저장 중…' : '저장'}</button></div></div>
    <header className="document-page-header">
      <label className="document-page-title-field"><span>페이지 제목</span><input className="document-page-title" aria-label="페이지 제목" placeholder={DEFAULT_PAGE_TITLE} value={metadata.title} onChange={(event) => setMetadata({ ...metadata, title: event.target.value })} /></label>
      <div className="document-page-meta">
        <label>년도<select aria-label="지원 년도" value={metadata.year} onChange={(event) => setMetadata({ ...metadata, year: event.target.value })}><option value="">미분류</option>{Array.from({ length: 31 }, (_, index) => currentYear + 5 - index).map((year) => <option key={year} value={year}>{year}년</option>)}</select></label>
        <label>반기<select aria-label="지원 반기" value={metadata.half} onChange={(event) => setMetadata({ ...metadata, half: event.target.value as ApplicationHalf | '' })}><option value="">미분류</option>{applicationHalfOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>상태<select aria-label="지원 상태" value={metadata.status} onChange={(event) => setMetadata({ ...metadata, status: event.target.value as ApplicationStatus | '' })}><option value="">미분류</option>{applicationStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>지원일<input aria-label="지원일" type="datetime-local" value={metadata.appliedAt} onChange={(event) => setMetadata({ ...metadata, appliedAt: event.target.value })} /></label>
      </div>
    </header>

    <div className="document-page-sections">
      {documentSectionOrder.map(({ key, label }, index) => <section className="document-page-section" key={key}>
        <h2>{index + 1}. {label}</h2>
        {key === 'COVER_LETTER'
          ? <CoverLetterAccordion blocks={content.sections[key]} applicationId={existingId || createdApplicationId || undefined} onChange={(blocks) => updateSection(key, blocks)} onUpload={upload} />
          : <DocumentSectionEditor sectionLabel={label} blocks={content.sections[key]} applicationId={existingId || createdApplicationId || undefined} onChange={(blocks) => updateSection(key, blocks)} onUpload={upload} onDraftTextChange={(text) => updateDraft(key, text)} />}
      </section>)}
    </div>
    {error && <p className="form-error document-feedback" role="alert">{error}</p>}
    {feedback && <p className="success-message document-feedback" role="status">{feedback}</p>}
    <button type="button" className="document-bottom-save" disabled={saving} onClick={() => void save()}>{saving ? '저장 중…' : '저장'}</button>
  </section>
}
