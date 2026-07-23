import { useState } from 'react'
import { getApiError } from '../../../api/errors'
import { formatFileSize, saveBlobResponse } from '../../../utils/files'
import type { EditableSubmissionFile } from '../../application-workspace/hooks/useApplicationEditor'
import { downloadSubmissionFile } from '../api'
import { useSubmissionFilesQuery } from '../hooks'
import { submissionFileTypeLabel } from '../labels'
import type { SubmissionFileType } from '../types'

const options = Object.entries(submissionFileTypeLabel).map(([value, label]) => ({ value: value as SubmissionFileType, label }))
type EditProps = { mode: 'edit'; files: EditableSubmissionFile[]; onAdd: (files: FileList | File[]) => void; onPatch: (key: string, patch: Partial<EditableSubmissionFile>) => void; onRemove: (key: string) => void; onRestore: (key: string) => void }
type Props = { mode?: 'view'; applicationId: string } | EditProps

export function SubmissionFilesSection(props: Props) {
  return props.mode === 'edit' ? <EditableSubmissionFiles {...props} /> : <SubmissionFilesView applicationId={props.applicationId} />
}

function SubmissionFilesView({ applicationId }: { applicationId: string }) {
  const files = useSubmissionFilesQuery(applicationId)
  const [downloadId, setDownloadId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const download = async (id: string, name: string) => {
    setError(null); setDownloadId(id)
    try { saveBlobResponse(await downloadSubmissionFile(applicationId, id), name) }
    catch (reason) { setError(getApiError(reason)?.message ?? '파일 다운로드에 실패했습니다.') }
    finally { setDownloadId(null) }
  }
  return <section className="panel file-section" aria-labelledby="submission-files-title"><h2 id="submission-files-title">제출 파일</h2>
    {files.isPending && <p role="status">제출 파일을 불러오는 중입니다.</p>}
    {files.isError && <p role="alert" className="form-error">{getApiError(files.error)?.message ?? '제출 파일을 불러오지 못했습니다.'}</p>}
    {files.data?.length === 0 && <p className="empty-state">등록된 제출 파일이 없습니다.</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    {!!files.data?.length && <ul className="file-list">{files.data.map((file) => <li className="file-card" key={file.id}><div className="file-card-heading"><div><strong>{file.originalFileName}</strong><span className="status-badge">{submissionFileTypeLabel[file.fileType]}</span></div><button type="button" disabled={downloadId === file.id} onClick={() => void download(file.id, file.originalFileName)}>{downloadId === file.id ? '다운로드 중…' : '다운로드'}</button></div><p>{formatFileSize(file.fileSize)} · {file.contentType}</p><p className="text-block">{file.description || '설명 없음'}</p><p className="muted">업로드 {new Date(file.createdAt).toLocaleString('ko-KR')}</p></li>)}</ul>}
  </section>
}

function EditableSubmissionFiles({ files, onAdd, onPatch, onRemove, onRestore }: EditProps) {
  return <section className="panel file-section"><div className="section-heading-row"><h2>제출 파일</h2><label className="button-like">제출 파일 추가<input className="visually-hidden" aria-label="제출 파일 추가" type="file" multiple accept=".pdf,.doc,.docx,.hwp,.hwpx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg" onChange={(event) => { if (event.target.files) onAdd(event.target.files); event.target.value = '' }} /></label></div>
    {files.filter((file) => !file.deleted).length === 0 && <p className="empty-state">등록된 제출 파일이 없습니다.</p>}
    <ul className="file-list">{files.filter((file) => !file.deleted).map((file) => <li className="file-card" key={file.key}><strong>{file.originalFileName}</strong><p>{formatFileSize(file.fileSize)} · {file.contentType || '알 수 없는 형식'}</p><label>제출 문서 유형<select value={file.fileType} onChange={(event) => onPatch(file.key, { fileType: event.target.value as SubmissionFileType })}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label>설명 (선택)<textarea value={file.description ?? ''} onChange={(event) => onPatch(file.key, { description: event.target.value || null })} /></label>{file.error && <p role="alert" className="form-error">{file.error}</p>}<button type="button" className="danger" onClick={() => onRemove(file.key)}>{file.isNew ? '신규 파일 제거' : '삭제 예정'}</button></li>)}</ul>
    {files.filter((file) => file.deleted).map((file) => <p key={file.key} className="field-help">{file.originalFileName} 삭제 예정 <button type="button" className="secondary" onClick={() => onRestore(file.key)}>삭제 취소</button></p>)}
  </section>
}
