import MockAdapter from 'axios-mock-adapter'
import { apiClient } from '../../api/client'
import { listApplications } from './api'

it('복수 상태와 고용 형태를 반복 쿼리 파라미터로 전송한다', async () => {
  const mock = new MockAdapter(apiClient)
  mock.onGet('/applications').reply(200, {
    content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true,
  })

  await listApplications({
    status: ['APPLIED', 'IN_PROGRESS'], employmentType: ['FULL_TIME', 'INTERN'], page: 0, size: 20,
  })

  const params = mock.history.get[0].params as URLSearchParams
  expect(params.getAll('status')).toEqual(['APPLIED', 'IN_PROGRESS'])
  expect(params.getAll('employmentType')).toEqual(['FULL_TIME', 'INTERN'])
  expect(params.get('page')).toBe('0')
  mock.restore()
})
