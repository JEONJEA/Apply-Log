import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import { App } from '../../App'
import { ProtectedLayout } from '../layout/ProtectedLayout'
import { ProtectedRoute } from '../../features/auth/ProtectedRoute'
import { DashboardPage } from '../../pages/DashboardPage'
import { CompaniesPage } from '../../pages/CompaniesPage'
import { CompanyDetailPage } from '../../pages/CompanyDetailPage'
import { HomePage } from '../../pages/HomePage'
import { LoginPage } from '../../pages/LoginPage'
import { OAuthCallbackPage } from '../../pages/OAuthCallbackPage'
import { NotFoundPage } from '../../pages/NotFoundPage'
import { JobPostingDetailPage } from '../../pages/JobPostingDetailPage'
import { ApplicationsPage } from '../../pages/ApplicationsPage'
import { ApplicationDocumentPage } from '../../pages/ApplicationDocumentPage'
import { TrashPage } from '../../pages/TrashPage'
import { InquiryCreatePage } from '../../pages/InquiryCreatePage'
import { InquiriesPage } from '../../pages/InquiriesPage'
import { InquiryDetailPage } from '../../pages/InquiryDetailPage'
import { AdminInquiriesPage } from '../../pages/AdminInquiriesPage'
import { AdminInquiryDetailPage } from '../../pages/AdminInquiryDetailPage'

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'oauth/callback', element: <OAuthCallbackPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <ProtectedLayout />,
            children: [
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'companies', element: <CompaniesPage /> },
              { path: 'companies/:companyId', element: <CompanyDetailPage /> },
              { path: 'job-postings/:jobPostingId', element: <JobPostingDetailPage /> },
              { path: 'applications', element: <ApplicationsPage /> },
              { path: 'applications/new', element: <ApplicationDocumentPage /> },
              { path: 'applications/:applicationId', element: <ApplicationDocumentPage /> },
              { path: 'trash', element: <TrashPage /> },
              { path: 'inquiries/new', element: <InquiryCreatePage /> },
              { path: 'inquiries', element: <InquiriesPage /> },
              { path: 'inquiries/:inquiryId', element: <InquiryDetailPage /> },
              { path: 'admin/inquiries', element: <AdminInquiriesPage /> },
              { path: 'admin/inquiries/:inquiryId', element: <AdminInquiryDetailPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
