import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header } from './Header'

export function AccountShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  return <div className="user-app pf-customer-portal">
    <Header onOpenFinder={() => navigate('/?new-order=1')}/>
    <main className="pf-portal-main">{children}</main>
    <footer className="pf-portal-footer"><span>✧ PERFUMIA</span><span>Thoughtfully yours · {new Date().getFullYear()}</span></footer>
  </div>
}
