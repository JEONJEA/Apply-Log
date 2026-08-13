import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import { RecentViewedApplications } from './DashboardSections'

beforeEach(() => {
  sessionStorage.clear()
})

function closeDetails(details: HTMLDetailsElement) {
  details.open = false
  fireEvent(details, new Event('toggle'))
}

it('최근 본 기록을 기업명별로 묶고 기업명을 눌러 직무 목록을 접었다 펼친다', () => {
  render(
    <MemoryRouter>
      <RecentViewedApplications applications={[
        { id: 'application-1', companyName: '영림원', title: '영림원', subtitle: 'ERP 인턴', viewedAt: '2026-08-13T00:00:00Z' },
        { id: 'application-2', companyName: ' 영림원 ', title: '영림원', subtitle: 'ERP 인턴2', viewedAt: '2026-08-12T00:00:00Z' },
        { id: 'application-3', companyName: '테크하임', title: '테크하임', subtitle: '유지보수 엔지니어', viewedAt: '2026-08-11T00:00:00Z' },
      ]} />
    </MemoryRouter>,
  )

  expect(screen.getAllByText('영림원')).toHaveLength(1)
  expect(screen.getByText('2개')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'ERP 인턴' })).toHaveAttribute('href', '/applications/application-1')
  expect(screen.getByRole('link', { name: 'ERP 인턴2' })).toHaveAttribute('href', '/applications/application-2')

  const companySummary = screen.getByText('영림원').closest('summary')
  expect(companySummary).toBeInTheDocument()
  const companyDetails = companySummary!.parentElement as HTMLDetailsElement
  fireEvent.click(companySummary!)
  expect(companyDetails.open).toBe(false)
  fireEvent.click(companySummary!)
  expect(companyDetails.open).toBe(true)
})

it('최근 본 기록의 접힘 상태를 다시 마운트해도 유지한다', () => {
  const applications = [
    { id: 'application-1', companyName: '영림원', title: '영림원', subtitle: 'ERP 인턴', viewedAt: '2026-08-13T00:00:00Z' },
  ]
  const view = render(<MemoryRouter><RecentViewedApplications applications={applications} /></MemoryRouter>)
  closeDetails(screen.getByText('영림원').closest('summary')!.parentElement as HTMLDetailsElement)
  view.unmount()

  render(<MemoryRouter><RecentViewedApplications applications={applications} /></MemoryRouter>)
  expect((screen.getByText('영림원').closest('summary')!.parentElement as HTMLDetailsElement).open).toBe(false)
})
