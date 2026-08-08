import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import type { Company } from '../../companies/types'
import { JobPostingSourceSection } from '../../job-posting-attachments/components/JobPostingSourceSection'
import type { useJobPostingAttachmentDraft } from '../../job-posting-attachments/useJobPostingAttachmentDraft'
import { jobPostingSchema, type JobPostingFormValues } from '../schemas'
import type { JobPostingInput } from '../types'

type SourceDraft = Pick<ReturnType<typeof useJobPostingAttachmentDraft>, 'files' | 'dirty' | 'add' | 'patch' | 'remove' | 'restore'>

interface Props {
  companies: Company[]
  initialValues?: JobPostingFormValues
  defaultCompanyId?: string
  submitLabel: string
  error?: unknown
  pending?: boolean
  jobPostingId?: string
  sourceDraft: SourceDraft
  onSubmit: (input: JobPostingInput) => Promise<void>
  onCancel?: () => void
}

function toApiDate(value: string) { return value ? new Date(value).toISOString() : null }

export function JobPostingForm({ companies, initialValues, defaultCompanyId, submitLabel, error, pending, jobPostingId, sourceDraft, onSubmit, onCancel }: Props) {
  const form = useForm<JobPostingFormValues>({
    resolver: zodResolver(jobPostingSchema),
    defaultValues: initialValues ?? { companyId: defaultCompanyId ?? '', title: '', position: '', recruitmentStartAt: '', recruitmentDeadlineAt: '', sourceUrl: '', originalContent: '' },
  })
  const initialValuesKey = JSON.stringify(initialValues)
  useEffect(() => { if (initialValues) form.reset(initialValues) }, [form, initialValuesKey])

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit({ ...values, title: values.title.trim() || null, position: values.position.trim() || null,
        recruitmentStartAt: toApiDate(values.recruitmentStartAt),
        recruitmentDeadlineAt: toApiDate(values.recruitmentDeadlineAt),
        sourceUrl: values.sourceUrl || null, originalContent: values.originalContent || null })
    } catch (submitError) {
      getApiError(submitError)?.fieldErrors?.forEach(({ field, reason }) => {
        if (field in values) form.setError(field as keyof JobPostingFormValues, { message: reason })
      })
    }
  })
  const apiError = getApiError(error)
  const cancel = () => {
    if ((form.formState.isDirty || sourceDraft.dirty)
      && !window.confirm('저장하지 않은 채용공고 변경사항이 있습니다. 취소하시겠습니까?')) return
    onCancel?.()
  }

  return <form className="domain-form" onSubmit={submit} noValidate>
    <section className="job-posting-form-section" aria-labelledby="job-posting-information-title">
      <h2 id="job-posting-information-title">채용공고 정보</h2>
      <label>기업<select aria-label="기업" {...form.register('companyId')}><option value="">선택</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {form.formState.errors.companyId && <p className="field-error">{form.formState.errors.companyId.message}</p>}
      <label>공고명<input aria-label="공고명" {...form.register('title')} /></label>{form.formState.errors.title && <p className="field-error">{form.formState.errors.title.message}</p>}
      <label>지원 직무<input aria-label="지원 직무" {...form.register('position')} /></label>{form.formState.errors.position && <p className="field-error">{form.formState.errors.position.message}</p>}
      <label>모집 시작 일시<input aria-label="모집 시작 일시" type="datetime-local" {...form.register('recruitmentStartAt')} /></label>{form.formState.errors.recruitmentStartAt && <p className="field-error">{form.formState.errors.recruitmentStartAt.message}</p>}
      <label>모집 마감 일시<input aria-label="모집 마감 일시" type="datetime-local" {...form.register('recruitmentDeadlineAt')} /></label>{form.formState.errors.recruitmentDeadlineAt && <p className="field-error">{form.formState.errors.recruitmentDeadlineAt.message}</p>}
      <label>공고 URL<input aria-label="공고 URL" type="url" {...form.register('sourceUrl')} /></label>{form.formState.errors.sourceUrl && <p className="field-error">{form.formState.errors.sourceUrl.message}</p>}
    </section>
    <JobPostingSourceSection mode="edit" jobPostingId={jobPostingId} originalContent={form.watch('originalContent') || null}
      onOriginalContentChange={(value) => form.setValue('originalContent', value ?? '', { shouldDirty: true })}
      files={sourceDraft.files} onAdd={sourceDraft.add} onPatch={sourceDraft.patch}
      onRemove={sourceDraft.remove} onRestore={sourceDraft.restore} />
    {Boolean(error) && !apiError?.fieldErrors?.length && <p role="alert" className="form-error">{apiError?.message ?? '채용공고 저장에 실패했습니다.'}</p>}
    <div className="button-row"><button disabled={pending}>{pending ? '저장 중…' : submitLabel}</button>{onCancel && <button type="button" disabled={pending} className="secondary" onClick={cancel}>취소</button>}</div>
  </form>
}

export function toFormDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}
