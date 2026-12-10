import { LogOut, Menu, ShieldAlert, UserCircle2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ onEmergencyClick }) {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const mobileLinks = role === 'counsellor'
    ? [{ label: 'Dashboard', path: '/counsellor-dashboard' }]
    : [
      { label: 'AI Chat', path: '/chat' },
      { label: 'Counsellors', path: '/counsellors' },
      { label: 'My sessions', path: '/my-sessions' },
      { label: 'Community', path: '/community' },
      { label: 'Resources', path: '/resources' },
    ];

  return (
    <nav className="sticky top-0 z-40 border-b border-slate-700/70 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
        <Link to={role === 'counsellor' ? '/counsellor-dashboard' : '/chat'} className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 text-lg font-bold text-white">
            M
          </div>
          <div>
            <p className="text-lg font-bold text-white">MindCampus</p>
          </div>
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          {role === 'counsellor' ? (
            <Link to="/counsellor-dashboard" className="text-sm text-slate-300 hover:text-white">Dashboard</Link>
          ) : (
            <>
              <Link to="/chat" className="text-sm text-slate-300 hover:text-white">AI Chat</Link>
              <Link to="/counsellors" className="text-sm text-slate-300 hover:text-white">Counsellors</Link>
              <Link to="/my-sessions" className="text-sm text-slate-300 hover:text-white">My sessions</Link>
              <Link to="/community" className="text-sm text-slate-300 hover:text-white">Community</Link>
              <Link to="/resources" className="text-sm text-slate-300 hover:text-white">Resources</Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onEmergencyClick}
            className="hidden items-center gap-2 rounded-full border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-red-200 sm:inline-flex"
          >
            <ShieldAlert className="h-4 w-4" />
            Emergency Helpline
          </button>

          <div className="hidden items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-2 md:flex">
            <UserCircle2 className="h-4 w-4 text-violet-300" />
            <span className="text-sm font-medium text-white">{user?.full_name || user?.email || 'User'}</span>
            <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-200">
              {role === 'counsellor' ? 'Counsellor' : 'Student'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="hidden items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 md:inline-flex"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="rounded-full border border-slate-700 bg-slate-900 p-2 text-slate-200 md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div id="mobile-navigation" className="border-t border-slate-700/70 px-4 py-3 md:hidden">
          <div className="grid gap-2">
            {mobileLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                {link.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={onEmergencyClick}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-3 text-left text-sm font-semibold text-red-200"
            >
              <ShieldAlert className="h-4 w-4" />
              Emergency Helpline
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-3 text-left text-sm font-medium text-slate-200"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
