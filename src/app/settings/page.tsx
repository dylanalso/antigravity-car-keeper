"use client";

import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { getUserProfile, updateUserProfile, UserProfile } from '@/lib/firebase/services/user';

export default function SettingsPage() {
  const { user, loading: authLoading, logout, deleteAccount } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const router = useRouter();

  const handleSignOut = async () => {
    await logout();
    router.push('/');
  };

  useEffect(() => {
    if (user) {
      getUserProfile(user.uid).then(p => {
        if (p) setProfile(p);
      });
    }
  }, [user]);

  const handleMeasurementChange = async (system: 'imperial' | 'metric') => {
    if (!user || !profile) return;
    setSavingSettings(true);
    try {
      await updateUserProfile(user.uid, { measurementSystem: system });
      setProfile({ ...profile, measurementSystem: system });
    } catch (error) {
      console.error("Error updating measurement system:", error);
      alert("Failed to update settings.");
    }
    setSavingSettings(false);
  };

  const handleDeleteAccount = async () => {
    if (window.confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      try {
        await deleteAccount();
        router.push('/');
      } catch (error: any) {
        if (error?.code === 'auth/requires-recent-login') {
          alert("For security reasons, you must sign out and sign back in before deleting your account.");
        } else {
          alert("Failed to delete account. Please try again.");
        }
      }
    }
  };

  if (authLoading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Settings...</p></div>;
  }

  if (!user) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Sign In Required</h2>
        <p>Please sign in to view your settings.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <h1 style={{ marginBottom: 'var(--space-6)' }}>Settings</h1>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        
        {/* Preferences Section */}
        <div className="glass-panel" style={{ padding: 'var(--space-6)' }}>
          <h2 style={{ marginBottom: 'var(--space-4)' }}>Preferences</h2>
          
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <label className="input-label">Measurement System</label>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 'var(--space-3)' }}>
              Choose whether to display measurements in Miles and Gallons, or Kilometers and Liters.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <button 
                className={profile?.measurementSystem === 'metric' ? 'btn-secondary' : 'btn-primary'}
                onClick={() => handleMeasurementChange('imperial')}
                disabled={savingSettings}
              >
                Imperial (mi, gal)
              </button>
              <button 
                className={profile?.measurementSystem === 'metric' ? 'btn-primary' : 'btn-secondary'}
                onClick={() => handleMeasurementChange('metric')}
                disabled={savingSettings}
              >
                Metric (km, L)
              </button>
            </div>
          </div>
        </div>

        {/* Account Section */}
        <div className="glass-panel" style={{ padding: 'var(--space-6)' }}>
          <h2 style={{ marginBottom: 'var(--space-4)' }}>Account</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--space-6)' }}>Signed in as <strong>{user.email}</strong></p>
          
          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <button 
              onClick={handleSignOut} 
              className="btn-secondary" 
            >
              Sign Out
            </button>
            <button 
              onClick={handleDeleteAccount} 
              className="btn-secondary" 
              style={{ color: '#ef4444', borderColor: '#ef4444' }}
            >
              Delete Account
            </button>
          </div>
        </div>
        
      </div>
    </div>
  );
}
