import MockAdapter from 'axios-mock-adapter'
import { apiClient } from '../../api/client'
import { uploadJobPostingAttachment } from './api'

it('채용공고 원본 파일을 독립된 multipart API로 전송한다', async () => {
  const mock = new MockAdapter(apiClient)
  mock.onPost('/job-postings/posting-1/attachments').reply((config) => {
    const form = config.data as FormData
    expect(form.get('file')).toBeInstanceOf(File)
    expect(form.get('attachmentType')).toBe('SCREENSHOT')
    expect(form.get('description')).toBeNull()
    return [201, { id: 'attachment-1' }]
  })

  await uploadJobPostingAttachment({ jobPostingId: 'posting-1', file: new File(['png'], 'posting.png'), attachmentType: 'SCREENSHOT', description: null })
  mock.restore()
})
