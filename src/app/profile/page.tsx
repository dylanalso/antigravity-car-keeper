"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import SignInPrompt from '@/components/SignInPrompt';
import { getUserProfile, updateUserProfile, checkUsernameAvailable, uploadProfileImage, UserProfile } from '@/lib/firebase/services/user';
import { getVehiclesByUser } from '@/lib/firebase/services/vehicle';
import { addPost, getPostsByUser, Post, getSavedPosts } from '@/lib/firebase/services/post';
import { uploadFile } from '@/lib/firebase/services/storage';
import { getFollowers, getFollowing } from '@/lib/firebase/services/follow';
import PostCard from '@/components/PostCard';
import Link from 'next/link';

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [vehicleCount, setVehicleCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ displayName: '', username: '', bio: '', isPrivate: false, hideFromSearch: false });
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostMedia, setNewPostMedia] = useState<File[]>([]);
  const [isPosting, setIsPosting] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);
  const [isHoveringPostBtn, setIsHoveringPostBtn] = useState(false);
  
  const [showImageModal, setShowImageModal] = useState(false);
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [followModalUsers, setFollowModalUsers] = useState<UserProfile[]>([]);
  const [followModalLoading, setFollowModalLoading] = useState(false);
  
  const [activeFeed, setActiveFeed] = useState<'posts' | 'saved'>('posts');
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);

  useEffect(() => {
    if (user) {
      fetchProfile(user.uid);
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (!followModalType || !user) return;
    const loadModalUsers = async () => {
      setFollowModalLoading(true);
      setFollowModalUsers([]);
      try {
        let uids: string[] = [];
        if (followModalType === 'followers') {
          uids = await getFollowers(user.uid);
        } else if (followModalType === 'following') {
          uids = await getFollowing(user.uid);
        }
        
        const profiles = await Promise.all(uids.map(uid => getUserProfile(uid)));
        setFollowModalUsers(profiles.filter(p => p !== null) as UserProfile[]);
      } catch (error) {
        console.error(`Error loading ${followModalType}:`, error);
      }
      setFollowModalLoading(false);
    };
    loadModalUsers();
  }, [followModalType, user]);

  const fetchProfile = async (uid: string) => {
    setLoading(true);
    try {
      const [data, userVehicles, userPosts, userSavedPosts] = await Promise.all([
        getUserProfile(uid),
        getVehiclesByUser(uid),
        getPostsByUser(uid),
        getSavedPosts(uid)
      ]);
      
      setVehicleCount(userVehicles.length);
      setPosts(userPosts);
      setSavedPosts(userSavedPosts);

      if (data) {
        setProfile(data);
        setEditForm({ 
          displayName: data.displayName || '', 
          username: data.username || '',
          bio: data.bio || '',
          isPrivate: !!data.isPrivate,
          hideFromSearch: !!data.hideFromSearch
        });
      } else if (user) {
        const fallbackProfile: UserProfile = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          bio: '',
          followersCount: 0,
          followingCount: 0,
          createdAt: new Date(),
          isPrivate: false,
          hideFromSearch: false
        };
        setProfile(fallbackProfile);
        setEditForm({ displayName: user.displayName || '', username: '', bio: '', isPrivate: false, hideFromSearch: false });
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0] || !user) return;
    const file = e.target.files[0];
    setUploadingImage(true);
    try {
      const url = await uploadProfileImage(user.uid, file);
      if (profile) setProfile({ ...profile, photoURL: url });
    } catch (error) {
      console.error("Error uploading image:", error);
      alert("Failed to upload image. Make sure Storage rules are configured correctly.");
    }
    setUploadingImage(false);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    setErrorMsg('');
    try {
      // Check username uniqueness if provided
      let finalUsername = editForm.username.trim().toLowerCase();
      if (finalUsername) {
        // Strip non-alphanumeric chars for standard username logic
        finalUsername = finalUsername.replace(/[^a-z0-9_]/g, '');
        const isAvailable = await checkUsernameAvailable(finalUsername, user.uid);
        if (!isAvailable) {
          setErrorMsg("Username is already taken.");
          setSaving(false);
          return;
        }
      }

      await updateUserProfile(user.uid, {
        displayName: editForm.displayName,
        username: finalUsername,
        bio: editForm.bio,
        isPrivate: editForm.isPrivate,
        hideFromSearch: editForm.hideFromSearch
      });
      // Update local state
      if (profile) {
        setProfile({ 
          ...profile, 
          displayName: editForm.displayName, 
          username: finalUsername,
          bio: editForm.bio,
          isPrivate: editForm.isPrivate,
          hideFromSearch: editForm.hideFromSearch
        });
      }
      setEditing(false);
    } catch (error) {
      console.error("Error updating profile", error);
      setErrorMsg("Failed to save profile.");
    }
    setSaving(false);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || (!newPostContent.trim() && newPostMedia.length === 0)) return;
    
    setIsPosting(true);
    try {
      let mediaUrls: string[] = [];
      if (newPostMedia.length > 0) {
        const uploadPromises = newPostMedia.map((file, index) => 
          uploadFile(`posts/${user.uid}/${Date.now()}_${index}`, file)
        );
        mediaUrls = await Promise.all(uploadPromises);
      }
      
      const postData = {
        authorUid: user.uid,
        content: newPostContent.trim(),
        mediaUrls,
        isPublic: !profile.isPrivate && !profile.hideFromSearch,
        createdAt: new Date()
      };
      
      const id = await addPost(postData);
      setPosts([{ id, ...postData, likesCount: 0, commentsCount: 0 } as Post, ...posts]);
      setNewPostContent('');
      setNewPostMedia([]);
      setShowPostForm(false);
    } catch (error) {
      console.error("Error creating post:", error);
      alert("Failed to create post.");
    }
    setIsPosting(false);
  };

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading...</p></div>;
  }

  if (!user) {
    return <SignInPrompt message="Please sign in to view your profile." />;
  }

  if (!profile) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Profile Data...</p></div>;
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-8)' }}>
        <div className="profile-header-container">
          <div className="profile-header-info">
            <div style={{ position: 'relative' }}>
              {profile.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img 
                  src={profile.photoURL} 
                  alt="Profile avatar" 
                  onClick={() => !editing && setShowImageModal(true)}
                  style={{ width: '100px', height: '100px', borderRadius: 'var(--radius-full)', objectFit: 'cover', cursor: editing ? 'default' : 'pointer' }}
                />
              ) : (
                <div style={{ width: '100px', height: '100px', borderRadius: 'var(--radius-full)', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '2rem', fontWeight: 'bold' }}>
                  {profile.displayName?.charAt(0) || 'U'}
                </div>
              )}
              {editing && (
                <label style={{ position: 'absolute', bottom: 0, right: 0, background: 'var(--accent-gradient)', color: '#fff', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: 'var(--shadow-md)' }}>
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} disabled={uploadingImage} />
                  <span style={{ fontSize: '1.2rem', lineHeight: 1 }}>+</span>
                </label>
              )}
            </div>
            
            <div className="profile-name-container">
              {editing ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <input 
                    type="text" 
                    className="input-field" 
                    value={editForm.displayName} 
                    onChange={(e) => setEditForm({...editForm, displayName: e.target.value})}
                    placeholder="Display Name"
                  />
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', marginRight: 'var(--space-1)' }}>@</span>
                    <input 
                      type="text" 
                      className="input-field" 
                      value={editForm.username} 
                      onChange={(e) => setEditForm({...editForm, username: e.target.value})}
                      placeholder="username"
                      style={{ padding: '0.5rem' }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="profile-name">{profile.displayName || 'No Name'}</h1>
                  {profile.username && <p className="profile-handle" style={{ color: 'var(--accent-color)' }}>@{profile.username}</p>}
                </>
              )}
            </div>
          </div>
          
          <div className="profile-header-actions">
            {editing ? (
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button className="btn-secondary" onClick={() => { setEditing(false); setErrorMsg(''); }} disabled={saving || uploadingImage}>Cancel</button>
                <button className="btn-primary" onClick={handleSave} disabled={saving || uploadingImage}>{saving ? 'Saving...' : 'Save'}</button>
              </div>
            ) : (
              <button className="btn-secondary" onClick={() => setEditing(true)}>Edit Profile</button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div style={{ padding: 'var(--space-3)', background: '#fee2e2', color: '#b91c1c', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)' }}>
            {errorMsg}
          </div>
        )}

        <div className="profile-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)', padding: 'var(--space-4) 0' }}>
          <div style={{ cursor: 'pointer' }} onClick={() => setFollowModalType('followers')}>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{profile.followersCount || 0}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Followers</span>
          </div>
          <div style={{ cursor: 'pointer' }} onClick={() => setFollowModalType('following')}>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{profile.followingCount || 0}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Following</span>
          </div>
          <Link href="/garage" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ cursor: 'pointer' }}>
              <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{vehicleCount}</span>
              <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Vehicles</span>
            </div>
          </Link>
          <div style={{ cursor: 'default' }}>
            <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{posts.length}</span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>Posts</span>
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-4)' }}>
          <h3 style={{ marginBottom: 'var(--space-3)' }}>About</h3>
          {editing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <textarea 
                className="input-field" 
                value={editForm.bio}
                onChange={(e) => setEditForm({...editForm, bio: e.target.value})}
                placeholder="Tell us about yourself and your cars..."
                rows={4}
                style={{ resize: 'vertical' }}
              />
              
              <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 'var(--space-4)' }}>
                <h3 style={{ marginBottom: 'var(--space-3)' }}>Privacy Settings</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      checked={editForm.isPrivate} 
                      onChange={(e) => setEditForm({...editForm, isPrivate: e.target.checked})} 
                      style={{ width: '18px', height: '18px' }}
                    />
                    <div>
                      <div style={{ fontWeight: 500 }}>Private Account</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Only your followers can see the vehicles in your garage.</div>
                    </div>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      checked={editForm.hideFromSearch} 
                      onChange={(e) => setEditForm({...editForm, hideFromSearch: e.target.checked})} 
                      style={{ width: '18px', height: '18px' }}
                    />
                    <div>
                      <div style={{ fontWeight: 500 }}>Hide from Search</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Your profile will not appear in the Explore tab.</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <p style={{ color: 'var(--text-primary)' }}>{profile.bio || 'This user hasn\'t written a bio yet.'}</p>
          )}
        </div>
      </div>

      {/* Feed Tabs */}
      {!editing && (
        <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', marginBottom: 'var(--space-6)', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
            <button 
              onClick={() => setActiveFeed('posts')}
              style={{ padding: 'var(--space-2) 0', background: 'transparent', border: 'none', borderBottom: activeFeed === 'posts' ? '2px solid var(--accent-color)' : '2px solid transparent', color: activeFeed === 'posts' ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: 'bold', cursor: 'pointer', fontSize: '1.1rem' }}
            >
              My Posts
            </button>
            <button 
              onClick={() => setActiveFeed('saved')}
              style={{ padding: 'var(--space-2) 0', background: 'transparent', border: 'none', borderBottom: activeFeed === 'saved' ? '2px solid var(--accent-color)' : '2px solid transparent', color: activeFeed === 'saved' ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: 'bold', cursor: 'pointer', fontSize: '1.1rem' }}
            >
              Saved
            </button>
          </div>
          <div style={{ marginBottom: 'var(--space-2)' }}>
            <button 
              className={showPostForm && !isHoveringPostBtn ? "" : "btn-primary"} 
              onClick={() => setShowPostForm(!showPostForm)} 
              onMouseEnter={() => setIsHoveringPostBtn(true)}
              onMouseLeave={() => setIsHoveringPostBtn(false)}
              style={{ 
                width: '36px', 
                height: '36px', 
                padding: 0, 
                borderRadius: '50%', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                fontSize: '1.5rem',
                lineHeight: 1,
                cursor: 'pointer',
                background: showPostForm && !isHoveringPostBtn ? 'var(--bg-tertiary)' : undefined,
                color: showPostForm && !isHoveringPostBtn ? 'var(--text-muted)' : undefined,
                border: showPostForm && !isHoveringPostBtn ? '1px solid var(--border-color)' : undefined
              }}
              title={showPostForm ? 'Cancel' : 'New Post'}
            >
              {showPostForm ? '×' : '+'}
            </button>
          </div>
        </div>
      )}

      {/* User's Posts Feed */}
      {!editing && activeFeed === 'posts' && (
        <div>
          {/* Make a Post */}
          {showPostForm && (
            <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-6)' }}>
              <h3 style={{ marginBottom: 'var(--space-3)' }}>Make a Post</h3>
              <form onSubmit={handleCreatePost}>
                <textarea 
                  className="input-field" 
                  placeholder="What's on your mind? Share an update..."
                  value={newPostContent}
                  onChange={e => setNewPostContent(e.target.value)}
                  rows={3}
                  style={{ marginBottom: 'var(--space-3)' }}
                />
                <div className="flex-between">
                  <div>
                    <label className="btn-secondary" style={{ display: 'inline-block', cursor: 'pointer' }}>
                      <input 
                        type="file" 
                        accept="image/*,video/*" 
                        multiple 
                        style={{ display: 'none' }}
                        onChange={e => {
                          if (e.target.files) {
                            setNewPostMedia(Array.from(e.target.files).slice(0, 4)); // max 4
                          }
                        }}
                      />
                      Add Media {newPostMedia.length > 0 && `(${newPostMedia.length})`}
                    </label>
                  </div>
                  <button type="submit" className="btn-primary" disabled={isPosting || (!newPostContent.trim() && newPostMedia.length === 0)}>
                    {isPosting ? 'Posting...' : 'Post'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {posts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>You haven't made any posts yet.</p>
          ) : (
            posts.map(post => (
              <PostCard 
                key={post.id} 
                post={post} 
                onDelete={(id) => setPosts(posts.filter(p => p.id !== id))} 
              />
            ))
          )}
        </div>
      )}

      {/* Saved Posts Feed */}
      {!editing && activeFeed === 'saved' && (
        <div style={{ marginTop: 'var(--space-4)' }}>
          {savedPosts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>You haven't saved any posts yet.</p>
          ) : (
            savedPosts.map(post => (
              <PostCard 
                key={post.id} 
                post={post} 
                onDelete={(id) => setSavedPosts(savedPosts.filter(p => p.id !== id))} 
              />
            ))
          )}
        </div>
      )}

      {/* Modals */}
      {showImageModal && profile.photoURL && (
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out' }}
          onClick={() => setShowImageModal(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profile.photoURL} alt="Full Profile" style={{ maxWidth: '90%', maxHeight: '90%', objectFit: 'contain', borderRadius: 'var(--radius-lg)' }} />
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
