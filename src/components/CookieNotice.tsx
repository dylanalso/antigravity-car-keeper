"use client";

import { useState, useEffect } from 'react';

export default function CookieNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const hasAccepted = localStorage.getItem('cookiesAccepted');
    if (!hasAccepted) {
      setShow(true);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('cookiesAccepted', 'true');
    setShow(false);
  };

  if (!show) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 'var(--space-4)',
      left: 'var(--space-4)',
      maxWidth: '450px',
      zIndex: 1000,
      padding: 'var(--space-4)',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-3)',
      boxShadow: 'var(--shadow-lg)'
    }} className="glass-panel animate-fade-in">
      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
        <div style={{ fontSize: '1.5rem' }}>🍪</div>
        <div>
          <h4 style={{ margin: 0, marginBottom: 'var(--space-1)', color: 'var(--text-primary)' }}>We value your privacy</h4>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            We use cookies to enhance your browsing experience and analyze our traffic. By clicking "Accept", you consent to our use of cookies.
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
        <button className="btn-secondary" onClick={() => { localStorage.setItem('cookiesAccepted', 'false'); setShow(false); }} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: '0.875rem' }}>
          Decline
        </button>
        <button className="btn-primary" onClick={handleAccept} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: '0.875rem' }}>
          Accept
        </button>
      </div>
    </div>
  );
}
