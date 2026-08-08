import { useState } from 'react'
import { getApiError } from '../../../api/errors'
import { saveBlobResponse } from '../../../utils/files'
import { downloadJobPostingAttachment } from '../api'
import { useJobPostingAttachmentsQuery } from '../hooks'
import { attachmentTypeLabel } from '../labels'
import type { JobPostingAttachmentType } from '../types'
import type { EditableAttachment } from '../useJobPostingAttachmentDraft'
import { AttachmentPreview } from './AttachmentPreview'
import { ClipboardImagePasteZone } from './ClipboardImagePasteZone'

const options = Object.entries(attachmentTypeLabel).map(([value, label]) => ({ value: value as JobPostingAttachmentType, label }))
type EditProps = { mode: 'edit'; jobPostingId?: string; files: EditableAttachment[]; onAdd: (files: FileList | File[], type?: JobPostingAttachmentType) => void; onPatch: (key: string, patch: Partial<EditableAttachment>) => void; onRemove: (key: string) => void; onRestore: (key: string) => void; embedded?: boolean }
type ViewProps = { mode?: 'view'; jobPostingId: string; embedded?: boolean; hasOriginalText?: boolean }
type Props = ViewProps | EditProps

export function JobPostingAttachmentsSection(props: Props) { return props.mode === 'edit' ? <EditableAttachments {...props} /> : <AttachmentsView {...props} /> }

function AttachmentsView({ jobPostingId, embedded = false, hasOriginalText = true }: ViewProps) {
  const files = useJobPostingAttachmentsQuery(jobPostingId)
  const [downloadId, setDownloadId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const download = async (id: string, name: string) => { setError(null); setDownloadId(id); try { saveBlobResponse(await downloadJobPostingAttachment(jobPostingId, id), name) } catch (reason) { setError(getApiError(reason)?.message ?? '원본 파일 다운로드에 실패했습니다.') } finally { setDownloadId(null) } }
  const content = <>
    {files.isPending && <p role="status">채용공고 원본 파일을 불러오는 중입니다.</p>}{files.isError && <p role="alert" className="form-error">{getApiError(files.error)?.message ?? '채용공고 원본 파일을 불러오지 못했습니다.'}</p>}{files.data?.length === 0 && <p className="empty-state">{hasOriginalText ? '저장된 원본 파일이 없습니다.' : '저장된 채용공고 원본이 없습니다.'}</p>}{error && <p role="alert" className="form-error">{error}</p>}
    {!!files.data?.length && <ul className="file-list">{files.data.map((file) => <li className="file-card" key={file.id}><AttachmentPreview jobPostingId={jobPostingId} file={file} /><div className="file-card-heading"><div><strong>{file.originalFileName}</strong><span className="status-badge">{attachmentTypeLabel[file.attachmentType]}</span></div><button type="button" disabled={downloadId === file.id} onClick={() => void download(file.id, file.originalFileName)}>{downloadId === file.id ? '다운로드 중…' : '다운로드'}</button></div><p className="text-block">{file.description || '설명 없음'}</p><p className="muted">업로드 {new Date(file.createdAt).toLocaleString('ko-KR')}</p></li>)}</ul>}
  </>
  return embedded ? <div className="file-section">{content}</div> : <section className="panel file-section" aria-labelledby="posting-attachments-title"><h2 id="posting-attachments-title">채용공고 원본 파일</h2>{content}</section>
}

function EditableAttachments({ jobPostingId, files, onAdd, onPatch, onRemove, onRestore, embedded = false }: EditProps) {
  const content = <><div className="section-heading-row">{!embedded && <h2>채용공고 원본 파일</h2>}<label className="button-like">원본 파일 추가<input className="visually-hidden" aria-label="원본 파일 추가" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(event) => { if (event.target.files) onAdd(event.target.files); event.target.value = '' }} /></label></div>
    <p className="field-help">이미지나 PDF 파일을 추가하거나, 캡처 이미지를 Ctrl+V로 붙여넣으세요.</p>
    <ClipboardImagePasteZone onFiles={(selected) => onAdd(selected, 'SCREENSHOT')} />
    {files.filter((file) => !file.deleted).length === 0 && <p className="empty-state">저장된 원본 파일이 없습니다.</p>}
    <ul className="file-list">{files.filter((file) => !file.deleted).map((file) => <li className="file-card" key={file.key}><AttachmentPreview jobPostingId={file.serverId ? jobPostingId : undefined} file={{ id: file.serverId ?? file.key, originalFileName: file.originalFileName, contentType: file.contentType }} localUrl={file.previewUrl} /><strong>{file.originalFileName}</strong><label>원본 파일 유형<select value={file.attachmentType} onChange={(event) => onPatch(file.key, { attachmentType: event.target.value as JobPostingAttachmentType })}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label>파일 설명 (선택)<textarea value={file.description ?? ''} onChange={(event) => onPatch(file.key, { description: event.target.value || null })} /></label>{file.error && <p role="alert" className="form-error">{file.error}</p>}<button type="button" className="danger" onClick={() => onRemove(file.key)}>{file.isNew ? '신규 원본 파일 제거' : '삭제 예정'}</button></li>)}</ul>
    {files.filter((file) => file.deleted).map((file) => <div key={file.key}><p className="field-help">{file.originalFileName} 삭제 예정 <button type="button" className="secondary" onClick={() => onRestore(file.key)}>삭제 취소</button></p>{file.error && <p role="alert" className="form-error">{file.error}</p>}</div>)}
  </>
  return embedded ? <div className="file-section">{content}</div> : <section className="panel file-section">{content}</section>
}
