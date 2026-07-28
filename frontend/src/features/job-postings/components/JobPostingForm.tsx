import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import type { Company } from '../../companies/types'
import { jobPostingSchema, type JobPostingFormValues } from '../schemas'
import type { JobPostingInput } from '../types'

interface Props {
  companies: Company[]
  initialValues?: JobPostingFormValues
  defaultCompanyId?: string
  submitLabel: string
  error?: unknown
  pending?: boolean
  onSubmit: (input: JobPostingInput) => Promise<void>
  onCancel?: () => void
}

function toApiDate(value: string) { return value ? new Date(value).toISOString() : null }

export function JobPostingForm({ companies, initialValues, defaultCompanyId, submitLabel, error, pending, onSubmit, onCancel }: Props) {
  const form = useForm<JobPostingFormValues>({
    resolver: zodResolver(jobPostingSchema),
    defaultValues: initialValues ?? { companyId: defaultCompanyId ?? '', title: '', position: '', recruitmentStartAt: '', recruitmentDeadlineAt: '', sourceUrl: '', originalContent: '' },
  })
  useEffect(() => { if (initialValues) form.reset(initialValues) }, [form, initialValues])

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

  return <form className="domain-form" onSubmit={submit} noValidate>
    <label>기업<select aria-label="기업" {...form.register('companyId')}><option value="">선택</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {form.formState.errors.companyId && <p className="field-error">{form.formState.errors.companyId.message}</p>}
    <label>공고명<input aria-label="공고명" {...form.register('title')} /></label>{form.formState.errors.title && <p className="field-error">{form.formState.errors.title.message}</p>}
    <label>지원 직무<input aria-label="지원 직무" {...form.register('position')} /></label>{form.formState.errors.position && <p className="field-error">{form.formState.errors.position.message}</p>}
    <label>모집 시작 일시<input aria-label="모집 시작 일시" type="datetime-local" {...form.register('recruitmentStartAt')} /></label>{form.formState.errors.recruitmentStartAt && <p className="field-error">{form.formState.errors.recruitmentStartAt.message}</p>}
    <label>모집 마감 일시<input aria-label="모집 마감 일시" type="datetime-local" {...form.register('recruitmentDeadlineAt')} /></label>{form.formState.errors.recruitmentDeadlineAt && <p className="field-error">{form.formState.errors.recruitmentDeadlineAt.message}</p>}
    <label>원문 URL<input aria-label="원문 URL" type="url" {...form.register('sourceUrl')} /></label>{form.formState.errors.sourceUrl && <p className="field-error">{form.formState.errors.sourceUrl.message}</p>}
    <label>채용공고 원본 텍스트<textarea aria-label="채용공고 원본 텍스트" rows={12} placeholder="채용공고의 주요 내용이나 JD를 입력하거나 붙여넣으세요." {...form.register('originalContent')} /></label>
    {Boolean(error) && !apiError?.fieldErrors?.length && <p role="alert" className="form-error">{apiError?.message ?? '채용공고 저장에 실패했습니다.'}</p>}
    <div className="button-row"><button disabled={pending}>{submitLabel}</button>{onCancel && <button type="button" className="secondary" onClick={onCancel}>취소</button>}</div>
  </form>
}

export function toFormDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}
