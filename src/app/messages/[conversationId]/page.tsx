"use client";

import { useEffect, useState, useRef, use } from 'react';
import { useAuth } from '@/context/AuthContext';
import { subscribeToMessages, getConversation, sendMessage, Message, Conversation } from '@/lib/firebase/services/messaging';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';

export default function ChatPage({ params }: { params: Promise<{ conversationId: string }> }) {
  const { user, loading: authLoading } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [otherUser, setOtherUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  
  const resolvedParams = use(params);
  const conversationId = resolvedParams.conversationId;
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || authLoading) return;

    const setupChat = async () => {
      // Fetch conversation to find other user
      const convo = await getConversation(conversationId);
      if (convo) {
        const otherUid = convo.participants.find(p => p !== user.uid);
        if (otherUid) {
          const profile = await getUserProfile(otherUid);
          setOtherUser(profile);
        }
      }
      setLoading(false);
    };

    setupChat();

    // Subscribe to messages
    const unsubscribe = subscribeToMessages(conversationId, (newMessages) => {
      setMessages(newMessages);
      // Auto-scroll to bottom
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    });

    return () => unsubscribe();
  }, [conversationId, user, authLoading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMessage.trim()) return;

    const textToSend = newMessage.trim();
    setNewMessage(''); // optimistic clear
    
    try {
      await sendMessage(conversationId, user.uid, textToSend);
    } catch (error) {
      console.error("Error sending message:", error);
      alert("Failed to send message. Please try again.");
    }
  };

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Chat...</p></div>;
  }

  if (!user) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Sign In Required</h2>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column', padding: 'var(--space-4) 0' }}>
      {/* Header */}
      <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-3) var(--space-4)', marginBottom: 'var(--space-4)' }}>
        <Link href="/messages" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
          &larr; Back
        </Link>
        
        <Link href={`/profile/${otherUser?.uid}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', textDecoration: 'none', color: 'inherit', marginLeft: 'var(--space-4)' }}>
          {otherUser?.photoURL ? (
            <img 
              src={otherUser.photoURL} 
              alt="Avatar" 
              style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
              {otherUser?.displayName?.charAt(0) || 'U'}
            </div>
          )}
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{otherUser?.displayName || 'Unknown User'}</h2>
        </Link>
      </div>

      {/* Messages Area */}
      <div className="glass-panel" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
        {messages.length === 0 ? (
          <div className="flex-center" style={{ height: '100%', color: 'var(--text-muted)' }}>
            <p>Say hello to start the conversation!</p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.senderId === user.uid;
            return (
              <div key={msg.id} style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
                <div style={{ 
                  maxWidth: '70%', 
                  padding: 'var(--space-2) var(--space-4)', 
                  borderRadius: '1.5rem',
                  borderBottomRightRadius: isMe ? '4px' : '1.5rem',
                  borderBottomLeftRadius: isMe ? '1.5rem' : '4px',
                  background: isMe ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                  color: isMe ? '#fff' : 'var(--text-primary)',
                  boxShadow: 'var(--shadow-sm)'
                }}>
                  <p style={{ margin: 0, lineHeight: 1.4 }}>{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 'var(--space-2)' }}>
        <input 
          type="text" 
          className="input-field" 
          style={{ flex: 1, borderRadius: 'var(--radius-full)' }}
          placeholder="Message..." 
          value={newMessage}
          onChange={e => setNewMessage(e.target.value)}
          autoComplete="off"
        />
        <button 
          type="submit" 
          className="btn-primary" 
          style={{ borderRadius: 'var(--radius-full)', padding: '0 var(--space-5)' }}
          disabled={!newMessage.trim()}
        >
          Send
        </button>
      </form>
    </div>
  );
}
