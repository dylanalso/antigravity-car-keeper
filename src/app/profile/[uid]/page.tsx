"use client";

import { useEffect, useState, use } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import { getVehiclesByUser, Vehicle } from '@/lib/firebase/services/vehicle';
import { isFollowing, followUser, unfollowUser } from '@/lib/firebase/services/follow';
import Link from 'next/link';

export default function PublicProfilePage({ params }: { params: Promise<{ uid: string }> }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  const resolvedParams = use(params);
  const uid = resolvedParams.uid;

  useEffect(() => {
    fetchData(uid);
  }, [uid, user]);

  const fetchData = async (targetUid: string) => {
    setLoading(true);
    try {
      const [pData, vData] = await Promise.all([
        getUserProfile(targetUid),
        getVehiclesByUser(targetUid)
      ]);
      
      setProfile(pData);
      setVehicles(vData.filter(v => v.isPublic));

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
        <div className="flex-between" style={{ alignItems: 'flex-start', marginBottom: 'var(--space-6)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-5)', alignItems: 'center' }}>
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
            
            <div>
              <h1 style={{ fontSize: '2rem', marginBottom: '0' }}>{profile.displayName || 'No Name'}</h1>
              {profile.username && <p style={{ margin: 0, color: 'var(--accent-primary)', fontWeight: 500 }}>@{profile.username}</p>}
            </div>
          </div>
          
          <div>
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

        <div style={{ display: 'flex', gap: 'var(--space-6)', marginBottom: 'var(--space-6)', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)', padding: 'var(--space-4) 0' }}>
          <div>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{profile.followersCount || 0}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Followers</span>
          </div>
          <div>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{profile.followingCount || 0}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Following</span>
          </div>
          <div>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{vehicles.length}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Public Vehicles</span>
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
              <Link href={`/garage/${vehicle.id}`} key={vehicle.id}>
                <div className="glass-panel animate-fade-in" style={{ cursor: 'pointer', height: '100%' }}>
                  <h3 style={{ marginBottom: 'var(--space-1)' }}>{vehicle.year} {vehicle.make} {vehicle.model}</h3>
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>{vehicle.transmission}</p>
                </div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
