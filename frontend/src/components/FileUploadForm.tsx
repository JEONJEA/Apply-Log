import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { MAX_FILE_SIZE, formatFileSize } from '../utils/files'

const schema = z.object({
  file: z.custom<FileList>((value) => Boolean(value && typeof value === 'object' && 'length' in value && value.length === 1), '파일을 선택해 주세요.')
    .refine((files) => !files?.[0] || files[0].size > 0, '빈 파일은 업로드할 수 없습니다.')
    .refine((files) => !files?.[0] || files[0].size <= MAX_FILE_SIZE, '파일은 20MB 이하여야 합니다.'),
  type: z.string().min(1, '파일 유형을 선택해 주세요.'),
  description: z.string().max(1000, '설명은 1,000자 이하여야 합니다.'),
})

type Values = z.infer<typeof schema>
type Option = { value: string; label: string }

type Props = {
  typeLabel: string
  options: Option[]
  accept: string
  allowedText: string
  pending: boolean
  error?: string | null
  onSubmit: (value: { file: File; type: string; description: string | null }) => Promise<void>
}

export function FileUploadForm({ typeLabel, options, accept, allowedText, pending, error, onSubmit }: Props) {
  const { register, handleSubmit, reset, resetField, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema), defaultValues: { type: options[0]?.value ?? '', description: '' },
  })
  const [selected, setSelected] = useState<File | null>(null)
  const fileInput = useRef<HTMLInputElement | null>(null)
  const fileRegistration = register('file')
  const acceptedExtensions = new Set(accept.toLowerCase().split(',').map((value) => value.trim().replace(/^\./, '')))

  const submit = handleSubmit(async (values) => {
    const file = values.file[0]
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!acceptedExtensions.has(extension)) {
      setError('file', { message: '허용되지 않은 파일 확장자입니다.' })
      return
    }
    try {
      await onSubmit({ file, type: values.type, description: values.description.trim() || null })
      reset({ type: options[0]?.value ?? '', description: '' })
      resetField('file')
      if (fileInput.current) fileInput.current.value = ''
      setSelected(null)
    } catch {
      // Mutation state renders the API error and keeps the selected values for retry.
    }
  })

  return <form className="domain-form file-upload-form" onSubmit={submit}>
    <label>파일<input type="file" accept={accept} {...fileRegistration}
      ref={(element) => { fileRegistration.ref(element); fileInput.current = element }}
      onChange={(event) => { void fileRegistration.onChange(event); setSelected(event.target.files?.[0] ?? null) }} /></label>
    {errors.file && <p className="field-error">{errors.file.message}</p>}
    {selected && <p className="selected-file">선택: {selected.name} ({formatFileSize(selected.size)})</p>}
    <p className="field-help">{allowedText} · 파일당 최대 20MB</p>
    <label>{typeLabel}<select {...register('type')}>{options.map((option) =>
      <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    {errors.type && <p className="field-error">{errors.type.message}</p>}
    <label>설명 (선택)<textarea rows={2} {...register('description')} /></label>
    {errors.description && <p className="field-error">{errors.description.message}</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <button type="submit" disabled={pending}>{pending ? '업로드 중…' : '파일 업로드'}</button>
  </form>
}
