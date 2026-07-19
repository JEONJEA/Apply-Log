import MockAdapter from 'axios-mock-adapter'
import { apiClient } from '../../api/client'
import { downloadSubmissionFile, uploadSubmissionFile } from './api'

it('제출 파일을 multipart로 전송하고 다운로드를 Blob으로 요청한다', async () => {
  const mock = new MockAdapter(apiClient)
  mock.onPost('/applications/application-1/files').reply((config) => {
    const form = config.data as FormData
    expect(form.get('file')).toBeInstanceOf(File)
    expect(form.get('fileType')).toBe('RESUME')
    expect(form.get('description')).toBe('최종본')
    return [201, { id: 'file-1' }]
  })
  mock.onGet('/applications/application-1/files/file-1/download').reply(200, new Blob(['pdf']))

  await uploadSubmissionFile({ applicationId: 'application-1', file: new File(['pdf'], 'resume.pdf'), fileType: 'RESUME', description: '최종본' })
  await downloadSubmissionFile('application-1', 'file-1')
  expect(mock.history.get[0].responseType).toBe('blob')
  mock.restore()
})
