import { useState } from 'react'
import { FileUploadForm } from '../../../components/FileUploadForm'
import { getApiError } from '../../../api/errors'
import { formatFileSize, saveBlobResponse } from '../../../utils/files'
import { downloadSubmissionFile } from '../api'
import { useDeleteSubmissionFileMutation, useSubmissionFilesQuery, useUpdateSubmissionFileMutation, useUploadSubmissionFileMutation } from '../hooks'
import { submissionFileTypeLabel } from '../labels'
import type { SubmissionFileType } from '../types'

const options = Object.entries(submissionFileTypeLabel).map(([value, label]) => ({ value, label }))

export function SubmissionFilesSection({ applicationId }: { applicationId: string }) {
  const files = useSubmissionFilesQuery(applicationId)
  const upload = useUploadSubmissionFileMutation()
  const update = useUpdateSubmissionFileMutation()
  const remove = useDeleteSubmissionFileMutation()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [downloadId, setDownloadId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const download = async (id: string, name: string) => {
    setActionError(null); setDownloadId(id)
    try { saveBlobResponse(await downloadSubmissionFile(applicationId, id), name) }
    catch (error) { setActionError(getApiError(error)?.message ?? '파일 다운로드에 실패했습니다.') }
    finally { setDownloadId(null) }
  }

  return <section className="panel file-section" aria-labelledby="submission-files-title">
    <h2 id="submission-files-title">제출 파일</h2>
    <FileUploadForm typeLabel="제출 문서 유형" options={options} accept=".pdf,.doc,.docx,.hwp,.hwpx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"
      allowedText="PDF, DOC, DOCX, HWP, HWPX, PPT, PPTX, XLS, XLSX, TXT, PNG, JPG, JPEG"
      pending={upload.isPending} error={getApiError(upload.error)?.message}
      onSubmit={async ({ file, type, description }) => { await upload.mutateAsync({ applicationId, file, fileType: type as SubmissionFileType, description }) }} />

    {files.isPending && <p role="status">제출 파일을 불러오는 중입니다.</p>}
    {files.isError && <p role="alert" className="form-error">{getApiError(files.error)?.message ?? '제출 파일을 불러오지 못했습니다.'}</p>}
    {files.data?.length === 0 && <p className="empty-state">등록된 제출 파일이 없습니다.</p>}
    {update.isError && <p role="alert" className="form-error">{getApiError(update.error)?.message ?? '파일 정보 수정에 실패했습니다.'}</p>}
    {actionError && <p role="alert" className="form-error">{actionError}</p>}
    {!!files.data?.length && <ul className="file-list">{files.data.map((file) => <li className="file-card" key={file.id}>
      {editingId === file.id ? <FileMetadataForm initialType={file.fileType} initialDescription={file.description ?? ''}
        pending={update.isPending} onCancel={() => setEditingId(null)} onSave={async (fileType, description) => {
          await update.mutateAsync({ applicationId, fileId: file.id, update: { fileType, description: description.trim() || null } })
          setEditingId(null)
        }} /> : <>
        <div className="file-card-heading"><div><strong>{file.originalFileName}</strong><span className="status-badge">{submissionFileTypeLabel[file.fileType]}</span></div>
          <div className="button-row"><button type="button" disabled={downloadId === file.id} onClick={() => download(file.id, file.originalFileName)}>{downloadId === file.id ? '다운로드 중…' : '다운로드'}</button>
            <button type="button" className="secondary" onClick={() => setEditingId(file.id)}>정보 수정</button>
            <button type="button" className="danger" disabled={remove.isPending} onClick={async () => {
              if (!window.confirm(`'${file.originalFileName}' 파일을 삭제할까요?`)) return
              setActionError(null)
              try { await remove.mutateAsync({ applicationId, fileId: file.id }) }
              catch (error) { setActionError(getApiError(error)?.message ?? '파일 삭제에 실패했습니다.') }
            }}>삭제</button></div></div>
        <p>{formatFileSize(file.fileSize)} · {file.contentType}</p>
        <p className="text-block">{file.description || '설명 없음'}</p>
        <p className="muted">업로드 {new Date(file.createdAt).toLocaleString('ko-KR')}</p>
      </>}
    </li>)}</ul>}
  </section>
}

function FileMetadataForm({ initialType, initialDescription, pending, onCancel, onSave }: {
  initialType: SubmissionFileType; initialDescription: string; pending: boolean
  onCancel: () => void; onSave: (type: SubmissionFileType, description: string) => Promise<void>
}) {
  const [type, setType] = useState(initialType)
  const [description, setDescription] = useState(initialDescription)
  return <form className="domain-form" onSubmit={(event) => { event.preventDefault(); void onSave(type, description).catch(() => undefined) }}>
    <label>제출 문서 유형<select value={type} onChange={(event) => setType(event.target.value as SubmissionFileType)}>{options.map((option) =>
      <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    <label>설명 (선택)<textarea maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <div className="button-row"><button type="submit" disabled={pending}>저장</button><button type="button" className="secondary" onClick={onCancel}>취소</button></div>
  </form>
}
