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
import { ApplicationCreatePage } from '../../pages/ApplicationCreatePage'
import { ApplicationDetailPage } from '../../pages/ApplicationDetailPage'
import { TrashPage } from '../../pages/TrashPage'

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
              { path: 'applications/new', element: <ApplicationCreatePage /> },
              { path: 'applications/:applicationId', element: <ApplicationDetailPage /> },
              { path: 'trash', element: <TrashPage /> },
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
