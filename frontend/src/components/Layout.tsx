import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { fetchPapers, type Paper } from '../lib/api';
import {
  LayoutDashboard,
  UploadCloud,
  MessageSquare,
  Search as SearchIcon,
  History,
  Settings,
  LogOut,
  User as UserIcon,
  ChevronRight,
  BookOpen,
} from 'lucide-react';

interface LayoutProps {
  children?: React.ReactNode;
}

const navItems = [
  { name: 'Dashboard',      path: '/dashboard',  icon: LayoutDashboard },
  { name: 'Ask Paper',      path: '/ask',        icon: MessageSquare   },
  { name: 'History',        path: '/history',    icon: History         },
  { name: 'Settings',       path: '/settings',   icon: Settings        },
  { name: 'Profile',        path: '/profile',    icon: UserIcon        },
];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate  = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const { session } = useAuth();

  const currentPage = navItems.find(i => i.path === location.pathname)?.name ?? 'PaperLens';

  useEffect(() => {
    if (!session) return;

    setSearchLoading(true);
    fetchPapers(session)
      .then(setPapers)
      .catch(() => setPapers([]))
      .finally(() => setSearchLoading(false));
  }, [session]);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return papers
      .filter((paper) => {
        const title = paper.title || paper.original_filename || '';
        return (
          title.toLowerCase().includes(query) ||
          paper.original_filename.toLowerCase().includes(query) ||
          paper.status.toLowerCase().includes(query)
        );
      })
      .slice(0, 6);
  }, [papers, searchQuery]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const openPaper = (paper: Paper) => {
    localStorage.setItem('paperlens:selectedPaperId', paper.id);
    setSearchQuery('');
    setSearchOpen(false);
    navigate('/ask');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchResults[0]) {
      openPaper(searchResults[0]);
    }
    if (e.key === 'Escape') {
      setSearchOpen(false);
    }
  };
  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-6 py-7 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
             style={{ background: 'rgba(25,211,243,0.15)', border: '1px solid rgba(25,211,243,0.3)' }}>
          <BookOpen size={16} color="#19D3F3" strokeWidth={2} />
        </div>
        <div>
          <div className="text-[15px] font-700 tracking-tight text-[#EAF4FF] leading-none">PaperLens</div>
          <div className="text-[10px] text-[#566E8A] mt-0.5 font-medium tracking-widest uppercase">Research AI</div>
        </div>
      </div>
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {navItems.map(({ name, path, icon: Icon }) => {
          const active = location.pathname === path;
          return (
            <Link
              key={path}
              to={path}
              onClick={() => setMobileOpen(false)}
              className={`nav-item ${active ? 'active' : ''}`}
            >
              <Icon size={17} strokeWidth={1.75} />
              <span>{name}</span>
              {active && (
                <ChevronRight size={13} strokeWidth={1.75} className="ml-auto opacity-40" />
              )}
            </Link>
          );
        })}
      </nav>
      <div className="px-3 py-5 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
        <button
          onClick={handleLogout}
          className="nav-item w-full text-left hover:text-[#F87171]"
        >
          <LogOut size={17} strokeWidth={1.75} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen" style={{ background: '#020B18' }}>
      <aside
        className="hidden lg:flex flex-col fixed left-0 top-0 h-full z-50 w-[250px] rounded-r-2xl"
        style={{
          background:  '#071728',
          borderRight: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        <SidebarContent />
      </aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 left-0 h-full w-[250px] z-50 rounded-r-2xl transition-transform duration-300 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ background: '#071728', borderRight: '1px solid rgba(255,255,255,0.07)' }}
      >
        <SidebarContent />
      </aside>
      <div className="flex-1 flex flex-col min-h-screen lg:ml-[250px]">
        <header
          className="sticky top-0 z-30 flex items-center justify-between px-8 h-16"
          style={{
            background:   'rgba(2,11,24,0.85)',
            backdropFilter: 'blur(16px)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <button
            className="lg:hidden mr-4 text-[#94A7BD] hover:text-[#EAF4FF] transition-colors"
            onClick={() => setMobileOpen(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <line x1="3" y1="6"  x2="21" y2="6"  />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <span className="text-[15px] font-semibold text-[#EAF4FF]">{currentPage}</span>
          <div className="flex items-center gap-3 ml-auto">
            <div className="relative hidden md:block">
              <div
                className="flex w-[360px] items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-[#566E8A]"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
              >
                <SearchIcon size={14} strokeWidth={1.75} />
                <input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search papers..."
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-[#EAF4FF] outline-none placeholder:text-[#566E8A]"
                />
                <button
                  title="Upload Paper"
                  onClick={() => navigate('/upload')}
                  className="flex items-center hover:text-[#EAF4FF] transition-colors"
                >
                  <UploadCloud size={14} strokeWidth={1.75} />
                </button>
              </div>
              {searchOpen && searchQuery.trim() && (
                <div
                  className="absolute right-0 top-[44px] z-50 w-[360px] overflow-hidden rounded-xl"
                  style={{ background: '#06192C', border: '1px solid rgba(255,255,255,0.09)', boxShadow: '0 18px 45px rgba(0,0,0,0.45)' }}
                >
                  {searchLoading ? (
                    <div className="px-4 py-3 text-[13px] text-[#94A7BD]">Searching papers...</div>
                  ) : searchResults.length > 0 ? (
                    <div className="max-h-[300px] overflow-y-auto py-1">
                      {searchResults.map((paper) => (
                        <button
                          key={paper.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => openPaper(paper)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.04]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold text-[#EAF4FF]">
                              {paper.title || paper.original_filename}
                            </span>
                            <span className="block truncate text-[12px] text-[#566E8A]">
                              {paper.original_filename}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-semibold uppercase text-[#94A7BD]">
                            {paper.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="px-4 py-3 text-[13px] text-[#94A7BD]">No papers found.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
