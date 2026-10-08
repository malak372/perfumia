import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { clearSession, readSession } from '../../shared/auth'
import { BottleIcon, DashboardIcon, LogOut } from '../../shared/Icons'

export function AdminLayout(){
  const navigate=useNavigate();const session=readSession()
  function signOut(){clearSession();navigate('/admin/login',{replace:true})}
  return <div className="admin-shell"><aside className="admin-sidebar"><a className="admin-brand" href="/"><span>P</span><div><strong>PERFUMIA</strong><small>ADMIN CONSOLE</small></div></a><nav><NavLink to="/admin" end><DashboardIcon/> Dashboard</NavLink><NavLink to="/admin/perfumes"><BottleIcon/> Perfumes</NavLink></nav><div className="admin-sidebar-bottom"><div className="admin-user-card"><span>{(session?.user?.name||session?.user?.email||'A').slice(0,1).toUpperCase()}</span><div><strong>{session?.user?.name||'Administrator'}</strong><small>{session?.user?.email}</small></div></div><button onClick={signOut}><LogOut/> Sign out</button><a href="/">← Back to storefront</a></div></aside><div className="admin-workspace"><Outlet/></div></div>
}
