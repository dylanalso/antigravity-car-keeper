"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { subscribeToConversations, Conversation } from '@/lib/firebase/services/messaging';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';

export default function InboxPage() {
  const { user, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState<(Conversation & { otherUser?: UserProfile })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      if (!authLoading) setLoading(false);
      return;
    }

    const unsubscribe = subscribeToConversations(user.uid, async (convos) => {
      // For each conversation, fetch the other participant's profile
      const enhancedConvos = await Promise.all(convos.map(async (c) => {
        const otherUid = c.participants.find(p => p !== user.uid);
        let otherProfile;
        if (otherUid) {
          otherProfile = await getUserProfile(otherUid) || undefined;
        }
        return { ...c, otherUser: otherProfile };
      }));
      
      setConversations(enhancedConvos);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, authLoading]);

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Messages...</p></div>;
  }

  if (!user) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Sign In Required</h2>
        <p>Please sign in to view your messages.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <h1 style={{ marginBottom: 'var(--space-6)' }}>Messages</h1>

      {conversations.length === 0 ? (
        <div className="glass-panel flex-center" style={{ flexDirection: 'column', padding: 'var(--space-12) 0' }}>
          <h2 style={{ color: 'var(--text-muted)' }}>No messages yet</h2>
          <p style={{ marginBottom: 'var(--space-6)' }}>Find people in the community and start a conversation!</p>
          <Link href="/explore">
            <button className="btn-primary">Explore Community</button>
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {conversations.map(conv => (
            <Link href={`/messages/${conv.id}`} key={conv.id} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="glass-panel animate-fade-in hover-bg" style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center', cursor: 'pointer' }}>
                {conv.otherUser?.photoURL ? (
                  <img 
                    src={conv.otherUser.photoURL} 
                    alt="Avatar" 
                    style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ width: '50px', height: '50px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1.2rem' }}>
                    {conv.otherUser?.displayName?.charAt(0) || 'U'}
                  </div>
                )}
                
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="flex-between">
                    <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{conv.otherUser?.displayName || 'Unknown User'}</h3>
                    {conv.updatedAt && (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {new Date(conv.updatedAt.toMillis ? conv.updatedAt.toMillis() : conv.updatedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {conv.lastMessage || 'Start a conversation...'}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
