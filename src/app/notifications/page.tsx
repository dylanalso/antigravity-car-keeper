"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getNotifications, markAsRead, markAllAsRead, AppNotification } from '@/lib/firebase/services/notification';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState<(AppNotification & { senderProfile?: UserProfile | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (user) {
      loadNotifications(user.uid);
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  const loadNotifications = async (uid: string) => {
    setLoading(true);
    try {
      const notifs = await getNotifications(uid);
      
      // Fetch sender profiles
      const withProfiles = await Promise.all(notifs.map(async (n) => {
        const profile = await getUserProfile(n.senderUid);
        return { ...n, senderProfile: profile };
      }));
      
      setNotifications(withProfiles);
    } catch (error) {
      console.error("Error loading notifications:", error);
    }
    setLoading(false);
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    if (!user || !notif.id) return;
    
    // Mark as read if unread
    if (!notif.read) {
      try {
        await markAsRead(user.uid, notif.id);
        // Optimistic UI update
        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, read: true } : n));
      } catch (error) {
        console.error("Error marking notification as read:", error);
      }
    }

    // Redirect
    if (notif.type === 'follow') {
      router.push(`/profile/${notif.senderUid}`);
    } else if (notif.postId) {
      router.push(`/post/${notif.postId}`);
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await markAllAsRead(user.uid);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Notifications...</p></div>;
  }

  if (!user) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Sign In Required</h2>
        <p>Please sign in to view your notifications.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <div className="flex-between" style={{ marginBottom: 'var(--space-6)' }}>
        <h1 style={{ margin: 0 }}>Notifications</h1>
        {notifications.some(n => !n.read) && (
          <button className="btn-secondary" onClick={handleMarkAllRead} style={{ padding: '0.4rem 0.8rem', fontSize: '0.875rem' }}>
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="glass-panel flex-center" style={{ padding: 'var(--space-8) 0', color: 'var(--text-muted)' }}>
          <p>You don't have any notifications yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {notifications.map((notif) => (
            <div 
              key={notif.id} 
              onClick={() => handleNotificationClick(notif)}
              className="glass-panel hover-bg animate-fade-in" 
              style={{ 
                padding: 'var(--space-4)', 
                display: 'flex', 
                gap: 'var(--space-4)', 
                alignItems: 'center', 
                cursor: 'pointer',
                background: notif.read ? 'var(--bg-secondary)' : 'var(--bg-primary)',
                borderLeft: notif.read ? '1px solid var(--border-light)' : '3px solid var(--accent-color)'
              }}
            >
              <div>
                {notif.senderProfile?.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={notif.senderProfile.photoURL} alt="Avatar" style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1.2rem' }}>
                    {notif.senderProfile?.displayName?.charAt(0) || 'U'}
                  </div>
                )}
              </div>
              
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: '0.95rem' }}>
                  <span style={{ fontWeight: 'bold' }}>{notif.senderProfile?.username ? `@${notif.senderProfile.username}` : notif.senderProfile?.displayName || 'Someone'}</span>
                  {' '}
                  {notif.type === 'follow' && 'started following you.'}
                  {notif.type === 'like' && 'liked your post.'}
                  {notif.type === 'comment' && 'commented on your post.'}
                  {notif.type === 'repost' && 'reposted your post.'}
                </p>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {new Date(notif.createdAt).toLocaleDateString()} {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              
              {!notif.read && (
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-color)' }}></div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
