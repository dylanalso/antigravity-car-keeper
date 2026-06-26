"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getFollowing } from '@/lib/firebase/services/follow';
import { getFeedPosts, FeedPost } from '@/lib/firebase/services/feed';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';

interface FeedGroup {
  id: string;
  ownerUid: string;
  ownerProfile?: UserProfile;
  vehicleId: string;
  vehicleName: string;
  posts: FeedPost[];
}

export default function FeedPage() {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [feedGroups, setFeedGroups] = useState<FeedGroup[]>([]);
  const [followingCount, setFollowingCount] = useState(0);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user) {
      fetchFeed();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  const fetchFeed = async () => {
    if (!user) return;
    setLoading(true);
    
    try {
      const followingUids = await getFollowing(user.uid);
      setFollowingCount(followingUids.length);

      if (followingUids.length > 0) {
        const posts = await getFeedPosts(followingUids);
        
        // Fetch profiles
        const uniqueOwnerUids = Array.from(new Set(posts.map(p => p.ownerUid)));
        const profilesList = await Promise.all(uniqueOwnerUids.map(uid => getUserProfile(uid)));
        
        const profilesMap: Record<string, UserProfile> = {};
        profilesList.forEach(p => {
          if (p) profilesMap[p.uid] = p;
        });

        // Group consecutive posts
        const groups: FeedGroup[] = [];
        let currentGroup: FeedGroup | null = null;

        for (const post of posts) {
          if (!currentGroup) {
            currentGroup = {
              id: post.id || Math.random().toString(),
              ownerUid: post.ownerUid,
              ownerProfile: profilesMap[post.ownerUid],
              vehicleId: post.vehicleId,
              vehicleName: post.vehicleName,
              posts: [post]
            };
          } else if (currentGroup.ownerUid === post.ownerUid && currentGroup.vehicleId === post.vehicleId) {
            currentGroup.posts.push(post);
          } else {
            groups.push(currentGroup);
            currentGroup = {
              id: post.id || Math.random().toString(),
              ownerUid: post.ownerUid,
              ownerProfile: profilesMap[post.ownerUid],
              vehicleId: post.vehicleId,
              vehicleName: post.vehicleName,
              posts: [post]
            };
          }
        }
        if (currentGroup) {
          groups.push(currentGroup);
        }
        
        setFeedGroups(groups);
      }
    } catch (error) {
      console.error("Error fetching feed:", error);
    }
    setLoading(false);
  };

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  const renderPostContent = (post: FeedPost) => {
    switch (post.type) {
      case 'VEHICLE_ADDED':
        return <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Added to their garage.</p>;
      case 'MAINTENANCE_ADDED':
        return (
          <div style={{ background: 'var(--bg-tertiary)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Maintenance: {post.details?.title}</span>
              {post.details?.cost ? <span style={{ color: 'var(--accent-primary)', fontWeight: 'bold' }}>${post.details.cost}</span> : null}
            </div>
            {post.details?.description && <p style={{ margin: 'var(--space-1) 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>{post.details.description}</p>}
          </div>
        );
      case 'TODO_ADDED':
        return (
          <div style={{ background: 'var(--bg-tertiary)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <span style={{ width: '16px', height: '16px', border: '2px solid var(--text-muted)', borderRadius: '4px' }}></span>
            <span style={{ color: 'var(--text-primary)' }}>New To-Do: {post.details?.title}</span>
          </div>
        );
      case 'FUEL_ADDED':
        return (
          <div style={{ background: 'var(--bg-tertiary)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Refueled {post.details?.volume} gal</span>
            {post.details?.cost ? <span style={{ color: 'var(--accent-primary)', fontWeight: 'bold' }}>${post.details.cost}</span> : null}
          </div>
        );
      default:
        return null;
    }
  };

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Feed...</p></div>;
  }

  if (!user) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Sign In Required</h2>
        <p>Please sign in to view your social feed.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <div className="flex-between" style={{ marginBottom: 'var(--space-6)' }}>
        <h1>My Feed</h1>
        <Link href="/explore">
          <button className="btn-secondary">Find Users</button>
        </Link>
      </div>

      {followingCount === 0 ? (
        <div className="glass-panel flex-center" style={{ flexDirection: 'column', padding: 'var(--space-12) var(--space-4)', textAlign: 'center' }}>
          <h2 style={{ color: 'var(--text-muted)' }}>Your feed is empty!</h2>
          <p style={{ marginBottom: 'var(--space-6)' }}>You aren't following anyone yet. Find some fellow enthusiasts to see their cars here.</p>
          <Link href="/explore">
            <button className="btn-primary">Explore Community</button>
          </Link>
        </div>
      ) : feedGroups.length === 0 ? (
        <div className="glass-panel flex-center" style={{ flexDirection: 'column', padding: 'var(--space-12) var(--space-4)', textAlign: 'center' }}>
          <h2 style={{ color: 'var(--text-muted)' }}>No updates found.</h2>
          <p>The users you follow haven't posted anything yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {feedGroups.map(group => {
            const isExpanded = expandedGroups[group.id];
            const visiblePosts = isExpanded ? group.posts : group.posts.slice(0, 3);
            const hiddenCount = group.posts.length - 3;

            return (
              <div key={group.id} className="glass-panel animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Group Header */}
                <div style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--border-light)', display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                  <Link href={`/profile/${group.ownerUid}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', textDecoration: 'none', color: 'inherit' }}>
                    {group.ownerProfile?.photoURL ? (
                      <img 
                        src={group.ownerProfile.photoURL} 
                        alt="Avatar" 
                        style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                        {group.ownerProfile?.displayName?.charAt(0) || 'U'}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{group.ownerProfile?.displayName || 'Unknown User'}</h3>
                        {group.ownerProfile?.username && <span style={{ color: 'var(--accent-color)', fontSize: '0.9rem', fontWeight: 500 }}>@{group.ownerProfile.username}</span>}
                      </div>
                      <Link href={`/garage/${group.vehicleId}`} style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'none' }} className="hover-underline">
                        Updated {group.vehicleName}
                      </Link>
                    </div>
                  </Link>
                </div>

                {/* Group Posts */}
                <div style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {visiblePosts.map(post => (
                    <div key={post.id} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(post.createdAt).toLocaleDateString()}</span>
                      {renderPostContent(post)}
                    </div>
                  ))}

                  {hiddenCount > 0 && (
                    <button 
                      onClick={() => toggleGroup(group.id)} 
                      style={{ 
                        background: 'none', 
                        border: 'none', 
                        color: 'var(--accent-primary)', 
                        fontWeight: 'bold', 
                        cursor: 'pointer', 
                        textAlign: 'center',
                        padding: 'var(--space-2) 0',
                        marginTop: 'var(--space-2)'
                      }}
                    >
                      {isExpanded ? 'Collapse' : `Show ${hiddenCount} more updates`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
