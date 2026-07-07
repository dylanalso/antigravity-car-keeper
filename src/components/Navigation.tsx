"use client";

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getUnreadCount } from '@/lib/firebase/services/notification';

export default function Navigation() {
  const { user, signInWithGoogle, logout } = useAuth();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const isProfilePage = pathname === '/profile';

  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (user) {
      getUnreadCount(user.uid).then(setUnreadCount);
    } else {
      setUnreadCount(0);
    }
  }, [user]);

  const NavLinks = () => (
    <>
      <Link href="/feed" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>Feed</Link>
      <Link href="/explore" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>Explore</Link>
      <Link href="/stats" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>Stats</Link>
      <Link href="/garage" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>My Garage</Link>
      <Link href="/notifications" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
        Notifications
        {unreadCount > 0 && (
          <span style={{ background: 'var(--accent-color)', color: '#fff', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '10px', fontWeight: 'bold' }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Link>
    </>
  );

  return (
    <nav className="flex-between" style={{ background: 'var(--bg-primary)', position: 'sticky', top: 0, zIndex: 100}}>
      <div className="container flex-between" style={{ width: '100%' }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <img src="/carKeeper.svg" alt="Car Keeper Logo" style={{ height: '100px', width: 'auto', margin: '0px', padding: '0px' }} />
        </Link>
        
        {/* Desktop Navigation */}
        <div className="hide-on-mobile" style={{ gap: 'var(--space-4)', alignItems: 'center' }}>
          <NavLinks />
          
          {user ? (
            <div style={{ position: 'relative' }}>
              <div 
                onClick={() => setDropdownOpen(!dropdownOpen)}
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" style={{ width: '36px', height: '36px', borderRadius: '50%', border: '2px solid var(--border-light)' }} />
                ) : (
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                    {user.displayName?.charAt(0) || 'U'}
                  </div>
                )}
              </div>

              {dropdownOpen && (
                <div 
                  className="animate-fade-in" 
                  style={{ 
                    position: 'absolute', 
                    top: 'calc(100% + var(--space-2))', 
                    right: 0, 
                    width: '200px', 
                    padding: 'var(--space-2) 0',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: 'var(--shadow-lg)',
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)'
                  }}
                  onClick={() => setDropdownOpen(false)}
                >
                  <Link href="/profile" style={{ padding: 'var(--space-2) var(--space-4)', color: 'var(--text-primary)', textDecoration: 'none' }} className="hover-bg">
                    My Profile
                  </Link>
                  <Link href="/messages" style={{ padding: 'var(--space-2) var(--space-4)', color: 'var(--text-primary)', textDecoration: 'none' }} className="hover-bg">
                    Messages
                  </Link>
                  <Link href="/settings" style={{ padding: 'var(--space-2) var(--space-4)', color: 'var(--text-primary)', textDecoration: 'none' }} className="hover-bg">
                    Settings
                  </Link>
                  <button onClick={() => { logout(); setDropdownOpen(false); }} style={{ padding: 'var(--space-2) var(--space-4)', color: 'var(--danger)', textDecoration: 'none', background: 'none', border: 'none', textAlign: 'left', width: '100%', fontSize: '1rem', cursor: 'pointer' }} className="hover-bg">
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
              <button className="btn-primary" onClick={signInWithGoogle}>Sign In</button>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>By creating an account you agree to our terms of service</span>
            </div>
          )}
        </div>

        {/* Mobile Navigation Toggle */}
        <div className="show-on-mobile" style={{ alignItems: 'center', gap: 'var(--space-4)' }}>
          {user && (
            <Link 
              href="/profile"
              style={{ 
                display: 'flex', 
                alignItems: 'center',
                transition: 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                transform: isProfilePage ? 'scale(0)' : 'scale(1)',
                opacity: isProfilePage ? 0 : 1,
                width: isProfilePage ? '0px' : '32px',
                pointerEvents: isProfilePage ? 'none' : 'auto'
              }}
            >
              {user.photoURL ? (
                <img src={user.photoURL} alt="Avatar" style={{ width: '32px', height: '32px', borderRadius: '50%', border: '2px solid var(--border-light)' }} />
              ) : (
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.875rem' }}>
                  {user.displayName?.charAt(0) || 'U'}
                </div>
              )}
            </Link>
           )}
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)} 
            style={{ background: 'none', border: 'none', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-2)' }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {mobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </>
              ) : (
                <>
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div 
          className="show-on-mobile animate-fade-in" 
          style={{ 
            position: 'absolute', 
            top: '100%', 
            left: 0, 
            right: 0, 
            background: 'var(--bg-primary)', 
            borderBottom: '1px solid var(--border-color)', 
            padding: 'var(--space-4)', 
            flexDirection: 'column', 
            gap: 'var(--space-4)', 
            zIndex: 99,
            boxShadow: 'var(--shadow-md)'
          }}
        >
          <NavLinks />
          <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--border-light)', margin: 'var(--space-2) 0' }} />
          {user ? (
            <>
              <Link href="/profile" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>My Profile</Link>
              <Link href="/messages" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>Messages</Link>
              <Link href="/settings" onClick={() => setMobileMenuOpen(false)} style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>Settings</Link>
              <button onClick={() => { logout(); setMobileMenuOpen(false); }} style={{ fontWeight: 500, color: 'var(--danger)', background: 'none', border: 'none', textAlign: 'left', padding: 0, fontSize: '1rem' }}>Sign Out</button>
            </>
          ) : (
             <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', marginTop: 'var(--space-2)' }}>
               <button className="btn-primary" onClick={() => { signInWithGoogle(); setMobileMenuOpen(false); }} style={{ width: '100%' }}>Sign In</button>
               <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center' }}>By creating an account you agree to our terms of service</span>
             </div>
          )}
        </div>
      )}
    </nav>
  );
}
