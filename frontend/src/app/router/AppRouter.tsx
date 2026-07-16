import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import { App } from '../../App'
import { ProtectedRoute } from '../../features/auth/ProtectedRoute'
import { DashboardPage } from '../../pages/DashboardPage'
import { CompaniesPage } from '../../pages/CompaniesPage'
import { CompanyDetailPage } from '../../pages/CompanyDetailPage'
import { HomePage } from '../../pages/HomePage'
import { LoginPage } from '../../pages/LoginPage'
import { NotFoundPage } from '../../pages/NotFoundPage'
import { SignupPage } from '../../pages/SignupPage'
import { JobPostingDetailPage } from '../../pages/JobPostingDetailPage'

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'signup', element: <SignupPage /> },
      { path: 'login', element: <LoginPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'companies', element: <CompaniesPage /> },
          { path: 'companies/:companyId', element: <CompanyDetailPage /> },
          { path: 'job-postings/:jobPostingId', element: <JobPostingDetailPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
