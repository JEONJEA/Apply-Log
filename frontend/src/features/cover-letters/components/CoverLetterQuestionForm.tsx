import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import {
  coverLetterQuestionSchema,
  type CoverLetterQuestionFormValues,
} from '../schemas'
import type { CoverLetterQuestionInput } from '../types'

interface Props {
  initialValues?: CoverLetterQuestionFormValues
  defaultSequence?: number
  submitLabel: string
  error?: unknown
  pending?: boolean
  onSubmit: (input: CoverLetterQuestionInput) => Promise<void>
  onCancel: () => void
}

const emptyValues = (sequence: number): CoverLetterQuestionFormValues => ({
  content: '', sequence: String(sequence), characterLimit: '',
})

export function CoverLetterQuestionForm({
  initialValues, defaultSequence = 1, submitLabel, error, pending, onSubmit, onCancel,
}: Props) {
  const form = useForm<CoverLetterQuestionFormValues>({
    resolver: zodResolver(coverLetterQuestionSchema),
    defaultValues: initialValues ?? emptyValues(defaultSequence),
  })

  useEffect(() => {
    form.reset(initialValues ?? emptyValues(defaultSequence))
  }, [defaultSequence, form, initialValues])

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit({
        content: values.content.trim(),
        sequence: Number(values.sequence),
        characterLimit: values.characterLimit === '' ? null : Number(values.characterLimit),
      })
    } catch (submitError) {
      getApiError(submitError)?.fieldErrors?.forEach(({ field, reason }) => {
        if (field in values) form.setError(field as keyof CoverLetterQuestionFormValues, { message: reason })
      })
    }
  })
  const apiError = getApiError(error)

  return <form className="domain-form cover-letter-form" onSubmit={submit} noValidate>
    <label>문항 내용<textarea aria-label="문항 내용" rows={5} {...form.register('content')} /></label>
    {form.formState.errors.content && <p className="field-error">{form.formState.errors.content.message}</p>}
    <label>문항 순서<input aria-label="문항 순서" type="number" min={1} step={1} {...form.register('sequence')} /></label>
    {form.formState.errors.sequence && <p className="field-error">{form.formState.errors.sequence.message}</p>}
    <label>답변 글자 수 제한 (선택)<input aria-label="답변 글자 수 제한" type="number" min={1} max={20_000}
      step={1} {...form.register('characterLimit')} /></label>
    {form.formState.errors.characterLimit && <p className="field-error">{form.formState.errors.characterLimit.message}</p>}
    <p className="field-help">비워 두면 답변 공통 최대 길이인 20,000자가 적용됩니다.</p>
    {Boolean(error) && !apiError?.fieldErrors?.length && <p role="alert" className="form-error">
      {apiError?.message ?? '자기소개서 문항 저장에 실패했습니다.'}
    </p>}
    <div className="button-row">
      <button disabled={pending}>{submitLabel}</button>
      <button type="button" className="secondary" onClick={onCancel}>취소</button>
    </div>
  </form>
}
