import { useState } from 'react'
import { getApiError } from '../../../api/errors'
import { FileUploadForm } from '../../../components/FileUploadForm'
import { formatFileSize, saveBlobResponse } from '../../../utils/files'
import { downloadJobPostingAttachment } from '../api'
import { useDeleteJobPostingAttachmentMutation, useJobPostingAttachmentsQuery, useUpdateJobPostingAttachmentMutation, useUploadJobPostingAttachmentMutation } from '../hooks'
import { attachmentTypeLabel } from '../labels'
import type { JobPostingAttachmentType } from '../types'
import { AttachmentPreview } from './AttachmentPreview'
import { ClipboardImagePasteZone } from './ClipboardImagePasteZone'

const options = Object.entries(attachmentTypeLabel).map(([value, label]) => ({ value, label }))

export function JobPostingAttachmentsSection({ jobPostingId }: { jobPostingId: string }) {
  const files = useJobPostingAttachmentsQuery(jobPostingId)
  const upload = useUploadJobPostingAttachmentMutation()
  const update = useUpdateJobPostingAttachmentMutation()
  const remove = useDeleteJobPostingAttachmentMutation()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [downloadId, setDownloadId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const download = async (id: string, name: string) => {
    setActionError(null); setDownloadId(id)
    try { saveBlobResponse(await downloadJobPostingAttachment(jobPostingId, id), name) }
    catch (error) { setActionError(getApiError(error)?.message ?? '첨부파일 다운로드에 실패했습니다.') }
    finally { setDownloadId(null) }
  }

  return <section className="panel file-section" aria-labelledby="posting-attachments-title">
    <h2 id="posting-attachments-title">채용공고 첨부파일</h2>
    <ClipboardImagePasteZone onUpload={async (file) => {
      await upload.mutateAsync({ jobPostingId, file, attachmentType: 'SCREENSHOT', description: null })
    }} />
    <FileUploadForm typeLabel="첨부파일 유형" options={options} accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
      allowedText="PDF, PNG, JPG, JPEG, WEBP, TXT" pending={upload.isPending}
      error={getApiError(upload.error)?.message} onSubmit={async ({ file, type, description }) => {
        await upload.mutateAsync({ jobPostingId, file, attachmentType: type as JobPostingAttachmentType, description })
      }} />

    {files.isPending && <p role="status">채용공고 첨부파일을 불러오는 중입니다.</p>}
    {files.isError && <p role="alert" className="form-error">{getApiError(files.error)?.message ?? '첨부파일을 불러오지 못했습니다.'}</p>}
    {files.data?.length === 0 && <p className="empty-state">등록된 채용공고 자료가 없습니다.</p>}
    {update.isError && <p role="alert" className="form-error">{getApiError(update.error)?.message ?? '첨부파일 정보 수정에 실패했습니다.'}</p>}
    {actionError && <p role="alert" className="form-error">{actionError}</p>}
    {!!files.data?.length && <ul className="file-list">{files.data.map((file) => <li className="file-card" key={file.id}>
      {editingId === file.id ? <AttachmentMetadataForm initialType={file.attachmentType} initialDescription={file.description ?? ''}
        pending={update.isPending} onCancel={() => setEditingId(null)} onSave={async (attachmentType, description) => {
          await update.mutateAsync({ jobPostingId, attachmentId: file.id, update: { attachmentType, description: description.trim() || null } })
          setEditingId(null)
      }} /> : <>
        <AttachmentPreview jobPostingId={jobPostingId} file={file} />
        <div className="file-card-heading"><div><strong>{file.originalFileName}</strong><span className="status-badge">{attachmentTypeLabel[file.attachmentType]}</span></div>
          <div className="button-row"><button type="button" disabled={downloadId === file.id} onClick={() => download(file.id, file.originalFileName)}>{downloadId === file.id ? '다운로드 중…' : '다운로드'}</button>
            <button type="button" className="secondary" onClick={() => setEditingId(file.id)}>정보 수정</button>
            <button type="button" className="danger" disabled={remove.isPending} onClick={async () => {
              if (!window.confirm(`'${file.originalFileName}' 첨부파일을 삭제할까요?`)) return
              setActionError(null)
              try { await remove.mutateAsync({ jobPostingId, attachmentId: file.id }) }
              catch (error) { setActionError(getApiError(error)?.message ?? '첨부파일 삭제에 실패했습니다.') }
            }}>삭제</button></div></div>
        <p>{formatFileSize(file.fileSize)} · {file.contentType}</p>
        <p className="text-block">{file.description || '설명 없음'}</p>
        <p className="muted">업로드 {new Date(file.createdAt).toLocaleString('ko-KR')}</p>
      </>}
    </li>)}</ul>}
  </section>
}

function AttachmentMetadataForm({ initialType, initialDescription, pending, onCancel, onSave }: {
  initialType: JobPostingAttachmentType; initialDescription: string; pending: boolean
  onCancel: () => void; onSave: (type: JobPostingAttachmentType, description: string) => Promise<void>
}) {
  const [type, setType] = useState(initialType)
  const [description, setDescription] = useState(initialDescription)
  return <form className="domain-form" onSubmit={(event) => { event.preventDefault(); void onSave(type, description).catch(() => undefined) }}>
    <label>첨부파일 유형<select value={type} onChange={(event) => setType(event.target.value as JobPostingAttachmentType)}>{options.map((option) =>
      <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    <label>설명 (선택)<textarea maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <div className="button-row"><button type="submit" disabled={pending}>저장</button><button type="button" className="secondary" onClick={onCancel}>취소</button></div>
  </form>
}
