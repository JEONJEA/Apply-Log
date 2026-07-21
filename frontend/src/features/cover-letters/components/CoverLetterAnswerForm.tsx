import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { getApiError } from '../../../api/errors'
import { answerStatusOptions } from '../labels'
import {
  ANSWER_MAX_LENGTH,
  createCoverLetterAnswerSchema,
  type CoverLetterAnswerFormValues,
} from '../schemas'
import type { CoverLetterAnswerInput } from '../types'
import { codePointCount, formatCharacterCount } from '../utils'

interface Props {
  initialValues?: CoverLetterAnswerFormValues
  characterLimit: number | null
  error?: unknown
  pending?: boolean
  onSubmit: (input: CoverLetterAnswerInput) => Promise<void>
  onCancel: () => void
}

export function CoverLetterAnswerForm({
  initialValues, characterLimit, error, pending, onSubmit, onCancel,
}: Props) {
  const schema = useMemo(() => createCoverLetterAnswerSchema(characterLimit), [characterLimit])
  const form = useForm<CoverLetterAnswerFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues ?? { content: '', status: 'DRAFT' },
  })
  const content = form.watch('content')
  const effectiveLimit = characterLimit ?? ANSWER_MAX_LENGTH
  const count = codePointCount(content)
  const apiError = getApiError(error)

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit({ content: values.content, status: values.status })
    } catch (submitError) {
      getApiError(submitError)?.fieldErrors?.forEach(({ field, reason }) => {
        if (field in values) form.setError(field as keyof CoverLetterAnswerFormValues, { message: reason })
      })
    }
  })

  return <form className="domain-form cover-letter-answer-form" onSubmit={submit} noValidate>
    <label>답변 내용<textarea aria-label="답변 내용" rows={9} {...form.register('content')} /></label>
    <p className={`character-counter${count > effectiveLimit ? ' over-limit' : ''}`} aria-live="polite">
      {formatCharacterCount(count)} / {formatCharacterCount(effectiveLimit)}
    </p>
    {characterLimit != null && count > characterLimit && <p className="field-error" role="status">
      {formatCharacterCount(count - characterLimit)}자 초과했지만 저장할 수 있습니다.
    </p>}
    {form.formState.errors.content && <p className="field-error">{form.formState.errors.content.message}</p>}
    <label>답변 상태<select aria-label="답변 상태" {...form.register('status')}>
      {answerStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    {form.formState.errors.status && <p className="field-error">{form.formState.errors.status.message}</p>}
    {Boolean(error) && !apiError?.fieldErrors?.length && <p role="alert" className="form-error">
      {apiError?.message ?? '자기소개서 답변 저장에 실패했습니다.'}
    </p>}
    <div className="button-row">
      <button disabled={pending}>답변 저장</button>
      <button type="button" className="secondary" onClick={onCancel}>취소</button>
    </div>
  </form>
}
