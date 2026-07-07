"use client";

import { useAuth } from '@/context/AuthContext';

interface SignInPromptProps {
  message?: string;
}

export default function SignInPrompt({ message = "Please sign in to view this page." }: SignInPromptProps) {
  const { signInWithGoogle } = useAuth();
  
  return (
    <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column', gap: 'var(--space-4)', textAlign: 'center' }}>
      <h2>Sign In Required</h2>
      <p style={{ margin: 0 }}>{message}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', alignItems: 'center' }}>
        <button className="btn-primary" onClick={signInWithGoogle} style={{ padding: 'var(--space-3) var(--space-6)', fontSize: '1.1rem' }}>
          Sign In with Google
        </button>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>By creating an account you agree to our terms of service</span>
      </div>
    </div>
  );
}
