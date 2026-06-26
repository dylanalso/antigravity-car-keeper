"use client";

import { useEffect, useState, use } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import { getVehiclesByUser, Vehicle } from '@/lib/firebase/services/vehicle';
import { isFollowing, followUser, unfollowUser, getFollowers, getFollowing } from '@/lib/firebase/services/follow';
import { getPostsByUser, Post } from '@/lib/firebase/services/post';
import Link from 'next/link';

export default function PublicProfilePage({ params }: { params: Promise<{ uid: string }> }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [followModalUsers, setFollowModalUsers] = useState<UserProfile[]>([]);
  const [followModalLoading, setFollowModalLoading] = useState(false);

  const resolvedParams = use(params);
  const uid = resolvedParams.uid;

  useEffect(() => {
    fetchData(uid);
  }, [uid, user]);

  useEffect(() => {
    if (!followModalType || !uid) return;
    const loadModalUsers = async () => {
      setFollowModalLoading(true);
      setFollowModalUsers([]);
      try {
        let uids: string[] = [];
        if (followModalType === 'followers') {
          uids = await getFollowers(uid);
        } else if (followModalType === 'following') {
          uids = await getFollowing(uid);
        }
        
        const profiles = await Promise.all(uids.map(u => getUserProfile(u)));
        setFollowModalUsers(profiles.filter(p => p !== null) as UserProfile[]);
      } catch (error) {
        console.error(`Error loading ${followModalType}:`, error);
      }
      setFollowModalLoading(false);
    };
    loadModalUsers();
  }, [followModalType, uid]);

  const fetchData = async (targetUid: string) => {
    setLoading(true);
    try {
      const [pData, vData, postData] = await Promise.all([
        getUserProfile(targetUid),
        getVehiclesByUser(targetUid),
        getPostsByUser(targetUid)
      ]);
      
      setProfile(pData);
      setVehicles(vData.filter(v => v.isPublic));
      setPosts(postData);

      if (user && user.uid !== targetUid) {
        const followingStatus = await isFollowing(user.uid, targetUid);
        setFollowing(followingStatus);
      }
    } catch (error) {
      console.error("Error fetching public profile:", error);
    }
    setLoading(false);
  };

  const handleFollowToggle = async () => {
    if (!user || !profile) return;
    setFollowLoading(true);
    try {
      if (following) {
        await unfollowUser(user.uid, uid);
        setFollowing(false);
        setProfile({ ...profile, followersCount: Math.max(0, profile.followersCount - 1) });
      } else {
        await followUser(user.uid, uid);
        setFollowing(true);
        setProfile({ ...profile, followersCount: profile.followersCount + 1 });
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
      alert("Failed to update follow status. Check your database permissions.");
    }
    setFollowLoading(false);
  };

  if (loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Profile...</p></div>;
  }

  if (!profile) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>User Not Found</h2>
        <Link href="/explore">
          <button className="btn-secondary" style={{ marginTop: 'var(--space-4)' }}>Back to Explore</button>
        </Link>
      </div>
    );
  }

  const isSelf = user?.uid === uid;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <Link href="/explore" style={{ display: 'inline-block', marginBottom: 'var(--space-4)', color: 'var(--accent-primary)', fontWeight: 500 }}>
        &larr; Back to Explore
      </Link>

      <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-8)' }}>
        <div className="profile-header-container">
          <div className="profile-header-info">
            {profile.photoURL ? (
              <img 
                src={profile.photoURL} 
                alt="Profile avatar" 
                style={{ width: '100px', height: '100px', borderRadius: 'var(--radius-full)', objectFit: 'cover' }}
              />
            ) : (
              <div style={{ width: '100px', height: '100px', borderRadius: 'var(--radius-full)', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '2rem', fontWeight: 'bold' }}>
                {profile.displayName?.charAt(0) || 'U'}
              </div>
            )}
            
            <div className="profile-name-container">
              <h1 className="profile-name">{profile.displayName || 'No Name'}</h1>
              {profile.username && <p className="profile-handle" style={{ color: 'var(--accent-primary)' }}>@{profile.username}</p>}
            </div>
          </div>
          
          <div className="profile-header-actions">
            {isSelf ? (
              <Link href="/profile">
                <button className="btn-secondary">Edit My Profile</button>
              </Link>
            ) : user ? (
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button 
                  className="btn-secondary" 
                  onClick={async () => {
                    if (!user || !uid) return;
                    try {
                      const { getOrCreateConversation } = await import('@/lib/firebase/services/messaging');
                      const convId = await getOrCreateConversation(user.uid, uid);
                      window.location.href = `/messages/${convId}`;
                    } catch (e) {
                      console.error("Error starting chat:", e);
                    }
                  }}
                >
                  Message
                </button>
                <button 
                  className={following ? "btn-secondary" : "btn-primary"} 
                  onClick={handleFollowToggle}
                  disabled={followLoading}
                >
                  {following ? 'Following' : 'Follow'}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)', padding: 'var(--space-4) 0' }}>
          <div style={{ cursor: 'pointer' }} onClick={() => setFollowModalType('followers')}>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{profile.followersCount || 0}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Followers</span>
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => setFollowModalType('following')}>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{profile.followingCount || 0}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Following</span>
          </div>
          <div>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{vehicles.length}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Public Vehicles</span>
          </div>
          <div>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{posts.length}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Posts</span>
          </div>
        </div>

        <div>
          <h3 style={{ marginBottom: 'var(--space-3)' }}>About</h3>
          <p style={{ color: 'var(--text-primary)' }}>{profile.bio || 'This user hasn\'t written a bio yet.'}</p>
        </div>
      </div>

      <h2>Garage</h2>
      {profile.isPrivate && !isSelf && !following ? (
        <div className="glass-panel flex-center" style={{ marginTop: 'var(--space-4)', padding: 'var(--space-6) 0' }}>
          <p style={{ color: 'var(--text-muted)' }}>This account is private. Follow them to see their vehicles.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
          {vehicles.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>This user has no public vehicles.</p>
          ) : (
            vehicles.map(vehicle => (
              <Link href={`/garage/${vehicle.id}`} key={vehicle.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="glass-panel animate-fade-in" style={{ cursor: 'pointer', height: '100%', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
                  {vehicle.photoUrl ? (
                    <img src={vehicle.photoUrl} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} style={{ width: '100%', height: '200px', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: '100%', height: '200px', background: 'var(--bg-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                      No Image
                    </div>
                  )}
                  <div style={{ padding: 'var(--space-4)' }}>
                    <h3 style={{ marginBottom: 'var(--space-1)' }}>{vehicle.year} {vehicle.make} {vehicle.model}</h3>
                    <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>{vehicle.transmission}</p>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {followModalType && (
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setFollowModalType(null)}
        >
          <div className="glass-panel" style={{ width: '400px', maxWidth: '90%', maxHeight: '80vh', display: 'flex', flexDirection: 'column', cursor: 'default' }} onClick={e => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 'var(--space-4)' }}>
              <h2 style={{ margin: 0, textTransform: 'capitalize' }}>{followModalType}</h2>
              <button className="btn-secondary" onClick={() => setFollowModalType(null)} style={{ padding: 'var(--space-1) var(--space-3)' }}>Close</button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, paddingRight: 'var(--space-2)' }}>
              {followModalLoading ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--space-4) 0' }}>Loading...</p>
              ) : followModalUsers.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--space-4) 0' }}>No users found.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {followModalUsers.map(u => (
                    <Link key={u.uid} href={`/profile/${u.uid}`} onClick={() => setFollowModalType(null)} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <div className="flex-between hover-bg" style={{ padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                          {u.photoURL ? (
                            <img src={u.photoURL} alt="Avatar" style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                              {u.displayName?.charAt(0) || 'U'}
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>{u.displayName || 'No Name'}</div>
                            {u.username && <div style={{ fontSize: '0.8rem', color: 'var(--accent-primary)' }}>@{u.username}</div>}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
