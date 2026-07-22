import { useEffect, useRef, useState } from 'react'
import { getApiError } from '../../../api/errors'
import { previewJobPostingAttachment } from '../api'
import type { JobPostingAttachment } from '../types'

const isImage = (contentType: string) => ['image/png', 'image/jpeg', 'image/webp'].includes(contentType)

export function AttachmentPreview({ jobPostingId, file, localUrl }: { jobPostingId?: string; file: Pick<JobPostingAttachment, 'id' | 'contentType' | 'originalFileName'>; localUrl?: string }) {
  const supported = isImage(file.contentType) || file.contentType === 'application/pdf'
  const [url, setUrl] = useState<string | null>(localUrl ?? null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(supported && !localUrl)
  const [expanded, setExpanded] = useState(false)
  const closeButton = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!supported) return
    if (localUrl) { setUrl(localUrl); setLoading(false); setError(null); return }
    if (!jobPostingId) { setLoading(false); setError('미리보기를 표시할 수 없습니다.'); return }
    let active = true
    let objectUrl: string | null = null
    setLoading(true)
    setError(null)
    void previewJobPostingAttachment(jobPostingId, file.id).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setUrl(objectUrl)
    }).catch((reason) => {
      if (active) setError(getApiError(reason)?.message ?? '미리보기를 불러오지 못했습니다.')
    }).finally(() => { if (active) setLoading(false) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [file.id, jobPostingId, localUrl, supported])

  useEffect(() => {
    if (!expanded) return
    closeButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false) }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [expanded])

  if (!supported) return <p className="field-help">이 파일 형식은 다운로드로 확인할 수 있습니다.</p>
  if (loading) return <p role="status">미리보기를 불러오는 중입니다.</p>
  if (error || !url) return <p role="alert" className="form-error">{error ?? '미리보기를 표시할 수 없습니다.'}</p>
  if (file.contentType === 'application/pdf') {
    return <object className="attachment-pdf-preview" data={url} type="application/pdf" aria-label={`${file.originalFileName} PDF 미리보기`}>
      <p>브라우저에서 PDF를 표시할 수 없습니다.</p>
    </object>
  }
  return <>
    <button type="button" className="attachment-image-button" onClick={() => setExpanded(true)} aria-label={`${file.originalFileName} 크게 보기`}>
      <img className="attachment-image-preview" src={url} alt={file.originalFileName} />
    </button>
    {expanded && <div className="preview-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setExpanded(false)
    }}>
      <div className="preview-modal" role="dialog" aria-modal="true" aria-label={`${file.originalFileName} 확대 미리보기`}>
        <button ref={closeButton} type="button" className="preview-modal-close" onClick={() => setExpanded(false)}>미리보기 닫기</button>
        <img src={url} alt={file.originalFileName} />
      </div>
    </div>}
  </>
}
