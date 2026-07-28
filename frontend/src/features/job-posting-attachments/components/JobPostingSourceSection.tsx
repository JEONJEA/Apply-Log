import type { EditableAttachment } from '../../application-workspace/hooks/useApplicationEditor'
import type { JobPostingAttachmentType } from '../types'
import { JobPostingAttachmentsSection } from './JobPostingAttachmentsSection'

type ViewProps = {
  mode?: 'view'
  jobPostingId: string
  originalContent: string | null
}

type EditProps = {
  mode: 'edit'
  jobPostingId: string
  originalContent: string | null
  onOriginalContentChange: (value: string | null) => void
  files: EditableAttachment[]
  onAdd: (files: FileList | File[], type?: JobPostingAttachmentType) => void
  onPatch: (key: string, patch: Partial<EditableAttachment>) => void
  onRemove: (key: string) => void
  onRestore: (key: string) => void
}

type Props = ViewProps | EditProps

export function JobPostingSourceSection(props: Props) {
  const hasOriginalText = Boolean(props.originalContent?.trim())
  return <section className="panel job-posting-source" aria-labelledby="job-posting-source-title">
    <h2 id="job-posting-source-title">채용공고 원본</h2>
    <div className="job-posting-source-part">
      <h3>채용공고 원본 텍스트</h3>
      {props.mode === 'edit'
        ? <label className="source-text-label"><span className="visually-hidden">채용공고 원본 텍스트</span><textarea aria-label="채용공고 원본 텍스트" rows={12}
          placeholder="채용공고의 주요 내용이나 JD를 입력하거나 붙여넣으세요."
          value={props.originalContent ?? ''} onChange={(event) => props.onOriginalContentChange(event.target.value || null)} /></label>
        : hasOriginalText ? <pre className="original-content">{props.originalContent}</pre> : <p className="empty-state">저장된 원본 텍스트가 없습니다.</p>}
    </div>
    <div className="job-posting-source-part">
      <h3>채용공고 원본 파일</h3>
      {props.mode === 'edit'
        ? <JobPostingAttachmentsSection mode="edit" embedded jobPostingId={props.jobPostingId} files={props.files}
          onAdd={props.onAdd} onPatch={props.onPatch} onRemove={props.onRemove} onRestore={props.onRestore} />
        : <JobPostingAttachmentsSection embedded jobPostingId={props.jobPostingId} hasOriginalText={hasOriginalText} />}
    </div>
  </section>
}
