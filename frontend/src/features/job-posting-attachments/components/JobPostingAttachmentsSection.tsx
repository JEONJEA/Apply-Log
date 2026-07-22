import { useState } from 'react'
import { getApiError } from '../../../api/errors'
import { formatFileSize, saveBlobResponse } from '../../../utils/files'
import type { EditableAttachment } from '../../application-workspace/hooks/useApplicationEditor'
import { downloadJobPostingAttachment } from '../api'
import { useJobPostingAttachmentsQuery } from '../hooks'
import { attachmentTypeLabel } from '../labels'
import type { JobPostingAttachmentType } from '../types'
import { AttachmentPreview } from './AttachmentPreview'
import { ClipboardImagePasteZone } from './ClipboardImagePasteZone'

const options = Object.entries(attachmentTypeLabel).map(([value, label]) => ({ value: value as JobPostingAttachmentType, label }))
type EditProps = { mode: 'edit'; jobPostingId: string; files: EditableAttachment[]; onAdd: (files: FileList | File[], type?: JobPostingAttachmentType) => void; onPatch: (key: string, patch: Partial<EditableAttachment>) => void; onRemove: (key: string) => void; onRestore: (key: string) => void }
type Props = { mode?: 'view'; jobPostingId: string } | EditProps

export function JobPostingAttachmentsSection(props: Props) { return props.mode === 'edit' ? <EditableAttachments {...props} /> : <AttachmentsView jobPostingId={props.jobPostingId} /> }

function AttachmentsView({ jobPostingId }: { jobPostingId: string }) {
  const files = useJobPostingAttachmentsQuery(jobPostingId)
  const [downloadId, setDownloadId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const download = async (id: string, name: string) => { setError(null); setDownloadId(id); try { saveBlobResponse(await downloadJobPostingAttachment(jobPostingId, id), name) } catch (reason) { setError(getApiError(reason)?.message ?? '첨부파일 다운로드에 실패했습니다.') } finally { setDownloadId(null) } }
  return <section className="panel file-section" aria-labelledby="posting-attachments-title"><h2 id="posting-attachments-title">채용공고 첨부파일</h2>
    {files.isPending && <p role="status">채용공고 첨부파일을 불러오는 중입니다.</p>}{files.isError && <p role="alert" className="form-error">{getApiError(files.error)?.message ?? '첨부파일을 불러오지 못했습니다.'}</p>}{files.data?.length === 0 && <p className="empty-state">등록된 채용공고 자료가 없습니다.</p>}{error && <p role="alert" className="form-error">{error}</p>}
    {!!files.data?.length && <ul className="file-list">{files.data.map((file) => <li className="file-card" key={file.id}><AttachmentPreview jobPostingId={jobPostingId} file={file} /><div className="file-card-heading"><div><strong>{file.originalFileName}</strong><span className="status-badge">{attachmentTypeLabel[file.attachmentType]}</span></div><button type="button" disabled={downloadId === file.id} onClick={() => void download(file.id, file.originalFileName)}>{downloadId === file.id ? '다운로드 중…' : '다운로드'}</button></div><p>{formatFileSize(file.fileSize)} · {file.contentType}</p><p className="text-block">{file.description || '설명 없음'}</p><p className="muted">업로드 {new Date(file.createdAt).toLocaleString('ko-KR')}</p></li>)}</ul>}
  </section>
}

function EditableAttachments({ jobPostingId, files, onAdd, onPatch, onRemove, onRestore }: EditProps) {
  return <section className="panel file-section"><div className="section-heading-row"><h2>채용공고 첨부파일</h2><label className="button-like">채용공고 자료 추가<input aria-label="채용공고 자료 추가" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt" hidden onChange={(event) => { if (event.target.files) onAdd(event.target.files); event.target.value = '' }} /></label></div>
    <ClipboardImagePasteZone onFiles={(selected) => onAdd(selected, 'SCREENSHOT')} />
    {files.filter((file) => !file.deleted).length === 0 && <p className="empty-state">등록된 채용공고 자료가 없습니다.</p>}
    <ul className="file-list">{files.filter((file) => !file.deleted).map((file) => <li className="file-card" key={file.key}><AttachmentPreview jobPostingId={file.serverId ? jobPostingId : undefined} file={{ id: file.serverId ?? file.key, originalFileName: file.originalFileName, contentType: file.contentType }} localUrl={file.previewUrl} /><strong>{file.originalFileName}</strong><p>{formatFileSize(file.fileSize)} · {file.contentType || '알 수 없는 형식'}</p><label>첨부파일 유형<select value={file.attachmentType} onChange={(event) => onPatch(file.key, { attachmentType: event.target.value as JobPostingAttachmentType })}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label>설명 (선택)<textarea value={file.description ?? ''} onChange={(event) => onPatch(file.key, { description: event.target.value || null })} /></label>{file.error && <p role="alert" className="form-error">{file.error}</p>}<button type="button" className="danger" onClick={() => onRemove(file.key)}>{file.isNew ? '신규 첨부자료 제거' : '삭제 예정'}</button></li>)}</ul>
    {files.filter((file) => file.deleted).map((file) => <p key={file.key} className="field-help">{file.originalFileName} 삭제 예정 <button type="button" className="secondary" onClick={() => onRestore(file.key)}>삭제 취소</button></p>)}
  </section>
}
