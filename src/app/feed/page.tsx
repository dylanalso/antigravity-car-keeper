"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getFollowing } from '@/lib/firebase/services/follow';
import { getFeedVehicles, Vehicle } from '@/lib/firebase/services/vehicle';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';

export default function FeedPage() {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState<(Vehicle & { ownerProfile?: UserProfile })[]>([]);
  const [followingCount, setFollowingCount] = useState(0);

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
        // Fetch vehicles from people we follow
        const feedVehicles = await getFeedVehicles(followingUids);
        
        // Fetch profiles for the owners to display their names/avatars
        const uniqueOwnerUids = Array.from(new Set(feedVehicles.map(v => v.ownerUid)));
        const profilesList = await Promise.all(uniqueOwnerUids.map(uid => getUserProfile(uid)));
        
        // Create a lookup dictionary
        const profilesMap: Record<string, UserProfile> = {};
        profilesList.forEach(p => {
          if (p) profilesMap[p.uid] = p;
        });

        // Attach profile to vehicle
        const vehiclesWithProfiles = feedVehicles.map(v => ({
          ...v,
          ownerProfile: profilesMap[v.ownerUid]
        }));
        
        setVehicles(vehiclesWithProfiles);
      }
    } catch (error) {
      console.error("Error fetching feed:", error);
    }
    setLoading(false);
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
        <div className="glass-panel flex-center" style={{ flexDirection: 'column', padding: 'var(--space-12) 0' }}>
          <h2 style={{ color: 'var(--text-muted)' }}>Your feed is empty!</h2>
          <p style={{ marginBottom: 'var(--space-6)' }}>You aren't following anyone yet. Find some fellow enthusiasts to see their cars here.</p>
          <Link href="/explore">
            <button className="btn-primary">Explore Community</button>
          </Link>
        </div>
      ) : vehicles.length === 0 ? (
        <div className="glass-panel flex-center" style={{ flexDirection: 'column', padding: 'var(--space-12) 0' }}>
          <h2 style={{ color: 'var(--text-muted)' }}>No vehicles found.</h2>
          <p>The users you follow haven't added any public vehicles to their garage yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {vehicles.map(vehicle => (
            <div key={vehicle.id} className="glass-panel animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
              {/* Post Header */}
              <div style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--border-light)', display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                <Link href={`/profile/${vehicle.ownerUid}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', textDecoration: 'none', color: 'inherit' }}>
                  {vehicle.ownerProfile?.photoURL ? (
                    <img 
                      src={vehicle.ownerProfile.photoURL} 
                      alt="Avatar" 
                      style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                      {vehicle.ownerProfile?.displayName?.charAt(0) || 'U'}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{vehicle.ownerProfile?.displayName || 'Unknown User'}</h3>
                      {vehicle.ownerProfile?.username && <span style={{ color: 'var(--accent-color)', fontSize: '0.9rem', fontWeight: 500 }}>@{vehicle.ownerProfile.username}</span>}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Added a vehicle to their garage</p>
                  </div>
                </Link>
              </div>

              {/* Post Body */}
              <Link href={`/garage/${vehicle.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div style={{ padding: 'var(--space-4)', cursor: 'pointer', transition: 'background 0.2s ease' }} className="hover-bg">
                  <h2 style={{ marginBottom: 'var(--space-2)' }}>{vehicle.year} {vehicle.make} {vehicle.model}</h2>
                  <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
                    <span style={{ padding: '2px 8px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-full)', fontSize: '0.8rem' }}>
                      {vehicle.transmission}
                    </span>
                  </div>
                  {vehicle.specs && (
                    <p style={{ margin: 0, color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {vehicle.specs}
                    </p>
                  )}
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
