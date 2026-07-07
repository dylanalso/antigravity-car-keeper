"use client";

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { searchUsers, UserProfile } from '@/lib/firebase/services/user';
import { getExplorePosts, Post } from '@/lib/firebase/services/post';
import { searchVehicles, Vehicle } from '@/lib/firebase/services/vehicle';
import { followUser, unfollowUser, getFollowing } from '@/lib/firebase/services/follow';
import PostCard from '@/components/PostCard';
import Link from 'next/link';

export default function ExplorePage() {
  const { user, loading: authLoading } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserProfile[]>([]);
  const [vehicleResults, setVehicleResults] = useState<Vehicle[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [followingSet, setFollowingSet] = useState<Set<string>>(new Set());
  const [followLoading, setFollowLoading] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!authLoading) {
      getExplorePosts(50).then(data => {
        setPosts(data);
        setLoadingPosts(false);
      }).catch(err => {
        console.error("Error fetching explore posts:", err);
        setLoadingPosts(false);
      });
      if (user) {
        getFollowing(user.uid).then(following => {
          setFollowingSet(new Set(following));
        });
      }
    }
  }, [authLoading, user]);

  const handleFollowToggle = async (targetUid: string) => {
    if (!user) return;
    
    setFollowLoading(prev => ({ ...prev, [targetUid]: true }));
    try {
      const isCurrentlyFollowing = followingSet.has(targetUid);
      if (isCurrentlyFollowing) {
        await unfollowUser(user.uid, targetUid);
        setFollowingSet(prev => {
          const next = new Set(prev);
          next.delete(targetUid);
          return next;
        });
      } else {
        await followUser(user.uid, targetUid);
        setFollowingSet(prev => {
          const next = new Set(prev);
          next.add(targetUid);
          return next;
        });
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
    }
    setFollowLoading(prev => ({ ...prev, [targetUid]: false }));
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setSearching(true);
    setHasSearched(true);
    try {
      const [usersData, vehiclesData] = await Promise.all([
        searchUsers(query.trim()),
        searchVehicles(query.trim())
      ]);
      // Filter out the current user and any users who have hidden themselves from search
      const filteredData = usersData.filter(p => {
        if (p.hideFromSearch) return false;
        if (user && p.uid === user.uid) return false;
        return true;
      });
      
      const filteredVehicles = vehiclesData.filter(v => {
        if (user && v.ownerUid === user.uid) return false;
        return true;
      });
      
      setResults(filteredData);
      setVehicleResults(filteredVehicles);
    } catch (error) {
      console.error("Error searching:", error);
    }
    setSearching(false);
  };

  if (authLoading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading...</p></div>;
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <h1 style={{ marginBottom: 'var(--space-2)' }}>Explore Community</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--space-6)' }}>Find other car enthusiasts to see what they're building.</p>

      <div className="glass-panel" style={{ marginBottom: 'var(--space-6)' }}>
        {user ? (
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 'var(--space-4)' }}>
            <input 
              type="text" 
              className="input-field" 
              placeholder="Search for users or vehicles..." 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn-primary" disabled={searching || !query.trim()}>
              {searching ? 'Searching...' : 'Search'}
            </button>
          </form>
        ) : (
          <div style={{ textAlign: 'center', padding: 'var(--space-4) 0' }}>
            <h3 style={{ marginBottom: 'var(--space-2)' }}>Want to search for builders?</h3>
            <p style={{ color: 'var(--text-secondary)' }}>Sign in to search for other users and view their garages.</p>
          </div>
        )}
      </div>

      <div>
        {hasSearched && results.length === 0 && vehicleResults.length === 0 && !searching && (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No matches found for "{query}"</p>
        )}

        {results.length > 0 && (
          <div style={{ marginBottom: 'var(--space-6)' }}>
            <h3 style={{ marginBottom: 'var(--space-4)' }}>Users</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {results.map(profile => (
                <div key={profile.uid} className="glass-panel animate-fade-in" style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
                  {profile.photoURL ? (
                    <img 
                      src={profile.photoURL} 
                      alt="Avatar" 
                      style={{ width: '60px', height: '60px', minWidth: '60px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                    />
                  ) : (
                    <div style={{ width: '60px', height: '60px', minWidth: '60px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1.25rem', flexShrink: 0 }}>
                      {profile.displayName?.charAt(0) || 'U'}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                    <div style={{ wordBreak: 'break-word', marginBottom: 'var(--space-2)' }}>
                      <h3 style={{ margin: 0, fontSize: '1.25rem', lineHeight: 1.2 }}>{profile.displayName || 'No Name'}</h3>
                      {profile.username && <p style={{ margin: 0, marginTop: '4px', color: 'var(--accent-color)', fontSize: '0.875rem' }}>@{profile.username}</p>}
                      <p style={{ margin: 0, marginTop: '4px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                        {profile.followersCount || 0} Followers
                      </p>
                    </div>
                    
                    <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                      {user && (
                        <button 
                          className="btn-secondary" 
                          style={{ padding: 'var(--space-2) var(--space-4)' }}
                          onClick={() => handleFollowToggle(profile.uid)}
                          disabled={followLoading[profile.uid]}
                        >
                          {followLoading[profile.uid] ? '...' : (followingSet.has(profile.uid) ? 'Following' : 'Follow')}
                        </button>
                      )}
                      <Link href={`/profile/${profile.uid}`}>
                        <button className="btn-primary" style={{ padding: 'var(--space-2) var(--space-4)' }}>View</button>
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {vehicleResults.length > 0 && (
          <div style={{ marginBottom: 'var(--space-6)' }}>
            <h3 style={{ marginBottom: 'var(--space-4)' }}>Vehicles</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-4)' }}>
              {vehicleResults.map(vehicle => (
                <Link key={vehicle.id} href={`/garage/${vehicle.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="glass-panel animate-fade-in" style={{ padding: 'var(--space-3)', display: 'flex', gap: 'var(--space-4)', alignItems: 'center', height: '100%', cursor: 'pointer' }}>
                    {vehicle.photoUrl ? (
                      <img src={vehicle.photoUrl} alt={vehicle.name} style={{ width: '80px', height: '80px', borderRadius: 'var(--radius-md)', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '80px', height: '80px', borderRadius: 'var(--radius-md)', background: 'var(--bg-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem' }}>
                        🚗
                      </div>
                    )}
                    <div>
                      <h4 style={{ margin: 0, marginBottom: 'var(--space-1)', color: 'var(--text-primary)', fontSize: '1.1rem' }}>{vehicle.name}</h4>
                      <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{vehicle.year} {vehicle.make} {vehicle.model}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 'var(--space-8)' }}>
        <h2 style={{ marginBottom: 'var(--space-4)' }}>Community Activity</h2>
        {loadingPosts ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading recent posts...</p>
        ) : posts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No recent activity to show.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {posts.map(post => (
              <PostCard 
                key={post.id} 
                post={post} 
                onDelete={(id) => setPosts(posts.filter(p => p.id !== id))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
