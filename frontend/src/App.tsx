import { Outlet } from 'react-router-dom'

export function App() {
  return (
    <div className="app-shell">
      <header className="app-header">ApplyLog</header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
