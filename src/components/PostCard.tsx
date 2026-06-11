"use client";

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/context/AuthContext';
import { Post, Comment, toggleLike, checkIfLiked, addComment, getComments, deletePost, deleteComment, updatePost, recordView, recordClick, recordShare, toggleSavePost, checkIfSaved, repostPost, getPostById } from '@/lib/firebase/services/post';
import { uploadFile } from '@/lib/firebase/services/storage';
import { getUserProfile, UserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';

interface PostCardProps {
  post: Post;
  onDelete?: (postId: string) => void;
}

export default function PostCard({ post, onDelete }: PostCardProps) {
  const { user } = useAuth();
  const [author, setAuthor] = useState<UserProfile | null>(null);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount);
  
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editMediaUrls, setEditMediaUrls] = useState<string[]>(post.mediaUrls || []);
  const [newEditMedia, setNewEditMedia] = useState<File[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const [expandedMediaUrl, setExpandedMediaUrl] = useState<string | null>(null);
  const [showStatsModal, setShowStatsModal] = useState(false);
  
  const [isSaved, setIsSaved] = useState(false);
  const [showRepostModal, setShowRepostModal] = useState(false);
  const [repostContent, setRepostContent] = useState('');
  const [originalPost, setOriginalPost] = useState<Post | null>(null);
  const [originalAuthor, setOriginalAuthor] = useState<UserProfile | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (post.repostOfId) {
      getPostById(post.repostOfId).then(p => {
        if (p) {
          setOriginalPost(p);
          getUserProfile(p.authorUid).then(profile => {
            if (profile) setOriginalAuthor(profile);
          });
        }
      });
    }
  }, [post.repostOfId]);

  useEffect(() => {
    if (!post.id || !cardRef.current) return;
    
    const viewedKey = `viewed_${post.id}`;
    if (sessionStorage.getItem(viewedKey)) return;

    let viewTimeout: NodeJS.Timeout;
    
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        viewTimeout = setTimeout(() => {
          if (user?.uid !== post.authorUid) {
            const cookiesAccepted = localStorage.getItem('cookiesAccepted');
            if (cookiesAccepted === 'true') {
              recordView(post.id!);
            }
          }
          sessionStorage.setItem(viewedKey, 'true');
          observer.disconnect();
        }, 1000);
      } else {
        clearTimeout(viewTimeout);
      }
    }, { threshold: 0.5 });

    observer.observe(cardRef.current);
    
    return () => {
      clearTimeout(viewTimeout);
      observer.disconnect();
    };
  }, [post.id]);

  useEffect(() => {
    // Fetch author details
    getUserProfile(post.authorUid).then(profile => {
      if (profile) setAuthor(profile);
    });
  }, [post.authorUid]);

  useEffect(() => {
    // Check if current user liked the post
    if (user && post.id) {
      checkIfLiked(post.id, user.uid).then(liked => setIsLiked(liked));
    }
  }, [user, post.id]);

  const handleLike = async () => {
    if (!user || !post.id) return;
    
    // Optimistic UI update
    const newLikedState = !isLiked;
    setIsLiked(newLikedState);
    setLikesCount(prev => newLikedState ? prev + 1 : prev - 1);
    
    try {
      await toggleLike(post.id, user.uid);
    } catch (error) {
      console.error("Error toggling like:", error);
      // Revert on failure
      setIsLiked(!newLikedState);
      setLikesCount(prev => !newLikedState ? prev + 1 : prev - 1);
    }
  };

  const toggleComments = async () => {
    setShowComments(!showComments);
    if (!showComments && comments.length === 0 && post.id) {
      setLoadingComments(true);
      const fetchedComments = await getComments(post.id);
      setComments(fetchedComments);
      setLoadingComments(false);
    }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !post.id || !newComment.trim()) return;
    
    setSubmittingComment(true);
    try {
      const addedComment = await addComment(post.id, user.uid, newComment.trim());
      setComments([...comments, addedComment]);
      setCommentsCount(prev => prev + 1);
      setNewComment('');
    } catch (error) {
      console.error("Error adding comment:", error);
    }
    setSubmittingComment(false);
  };

  const handleDeletePost = async () => {
    if (!post.id || !confirm("Are you sure you want to delete this post?")) return;
    try {
      await deletePost(post.id);
      if (onDelete) onDelete(post.id);
    } catch (error) {
      console.error("Error deleting post:", error);
    }
  };

  const handleUpdatePost = async () => {
    if (!post.id || (!editContent.trim() && editMediaUrls.length === 0 && newEditMedia.length === 0)) return;
    setIsUpdating(true);
    try {
      let finalMediaUrls = [...editMediaUrls];
      
      if (newEditMedia.length > 0 && user) {
        const uploadPromises = newEditMedia.map((file, index) => 
          uploadFile(`posts/${user.uid}/${Date.now()}_${index}`, file)
        );
        const uploadedUrls = await Promise.all(uploadPromises);
        finalMediaUrls = [...finalMediaUrls, ...uploadedUrls];
      }

      await updatePost(post.id, { content: editContent.trim(), mediaUrls: finalMediaUrls, isEdited: true });
      post.content = editContent.trim();
      post.mediaUrls = finalMediaUrls;
      post.isEdited = true;
      setIsEditing(false);
      setShowMenu(false);
    } catch (error) {
      console.error("Error updating post:", error);
    }
    setIsUpdating(false);
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!post.id || !confirm("Delete this comment?")) return;
    try {
      await deleteComment(post.id, commentId);
      setComments(comments.filter(c => c.id !== commentId));
      setCommentsCount(prev => prev - 1);
    } catch (error) {
      console.error("Error deleting comment:", error);
    }
  };

  const handleInteractionClick = () => {
    if (!post.id) return;
    const clickedKey = `clicked_${post.id}`;
    if (sessionStorage.getItem(clickedKey)) return;
    recordClick(post.id);
    sessionStorage.setItem(clickedKey, 'true');
  };

  const handleSave = async () => {
    if (!user || !post.id) return;
    try {
      const saved = await toggleSavePost(post.id, user.uid);
      setIsSaved(saved);
    } catch (error) {
      console.error(error);
    }
  };

  const handleShare = async () => {
    if (!post.id) return;
    try {
      const url = `${window.location.origin}/post/${post.id}`;
      if (navigator.share) {
        await navigator.share({ title: 'Car Keeper Post', url });
      } else {
        await navigator.clipboard.writeText(url);
        alert('Link copied to clipboard!');
      }
      recordShare(post.id);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRepost = async () => {
    if (!user || !post.id) return;
    try {
      await repostPost(post.id, user.uid, repostContent, true);
      alert('Successfully reposted!');
      setShowRepostModal(false);
      setRepostContent('');
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (user && post.id) {
      checkIfSaved(post.id, user.uid).then(setIsSaved);
    }
  }, [user, post.id]);

  const isVideo = (url: string) => {
    return url.match(/\.(mp4|webm|ogg)$/i) || url.includes('video');
  };

  return (
    <div ref={cardRef} className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-6)', padding: 'var(--space-4)' }}>
      {/* Header */}
      <div className="flex-between" style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <Link href={`/profile/${post.authorUid}`}>
            {author?.photoURL ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={author.photoURL} alt="Avatar" style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
              </>
            ) : (
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                {author?.displayName?.charAt(0) || 'U'}
              </div>
            )}
          </Link>
          <div>
            <Link href={`/profile/${post.authorUid}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div style={{ fontWeight: 'bold' }}>{author?.username ? `@${author.username}` : author?.displayName || 'Loading...'}</div>
            </Link>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {new Date(post.createdAt).toLocaleDateString()} at {new Date(post.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              {post.isEdited && <span> - Edited</span>}
            </div>
          </div>
        </div>
        {user?.uid === post.authorUid && (
          <div style={{ position: 'relative' }}>
            <button 
              onClick={() => setShowMenu(!showMenu)} 
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.5rem', padding: 'var(--space-1)', color: 'var(--text-muted)' }}
            >
              ⋮
            </button>
            {showMenu && (
              <div style={{ position: 'absolute', right: 0, top: '100%', zIndex: 10, display: 'flex', flexDirection: 'column', padding: 'var(--space-2)', gap: 'var(--space-1)', minWidth: '120px', background: 'var(--bg-secondary)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)' }}>
                <button 
                  onClick={() => { setShowStatsModal(true); setShowMenu(false); }} 
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 'var(--space-2)', fontSize: '0.875rem' }}
                >
                  Stats
                </button>
                <button 
                  onClick={() => { 
                    setIsEditing(true); 
                    setShowMenu(false); 
                    setEditContent(post.content);
                    setEditMediaUrls(post.mediaUrls || []);
                    setNewEditMedia([]);
                  }} 
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 'var(--space-2)', fontSize: '0.875rem' }}
                >
                  Edit
                </button>
                <button 
                  onClick={() => { handleDeletePost(); setShowMenu(false); }} 
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--danger)', textAlign: 'left', padding: 'var(--space-2)', fontSize: '0.875rem' }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Repost Wrapper UI */}
      {post.repostOfId && originalPost && (
        <div style={{ border: '1px solid var(--border-light)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)', background: 'var(--bg-tertiary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
            <Link href={`/profile/${originalPost.authorUid}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <span style={{ fontWeight: 'bold', fontSize: '0.9rem' }}>{originalAuthor?.username ? `@${originalAuthor.username}` : originalAuthor?.displayName || 'Loading...'}</span>
            </Link>
          </div>
          <p style={{ whiteSpace: 'pre-wrap', marginBottom: 'var(--space-3)', fontSize: '0.9rem' }}>{originalPost.content}</p>
          {originalPost.mediaUrls && originalPost.mediaUrls.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: originalPost.mediaUrls.length === 1 ? '1fr' : '1fr 1fr', gap: 'var(--space-2)' }}>
              {originalPost.mediaUrls.map((url, i) => (
                <div key={i} style={{ width: '100%', maxHeight: '200px', borderRadius: 'var(--radius-sm)', overflow: 'hidden', background: '#000', cursor: 'zoom-in' }} onClick={() => { handleInteractionClick(); setExpandedMediaUrl(url); }}>
                  {isVideo(url) ? (
                    <video src={url} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="media" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Content */}
      {isEditing ? (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <textarea 
            className="input-field" 
            value={editContent} 
            onChange={e => setEditContent(e.target.value)} 
            rows={3}
            style={{ width: '100%', marginBottom: 'var(--space-2)' }}
          />
          
          {/* Edit Media Section */}
          <div style={{ marginBottom: 'var(--space-3)' }}>
            {(editMediaUrls.length > 0 || newEditMedia.length > 0) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                {editMediaUrls.map((url, i) => (
                  <div key={`old-${i}`} style={{ position: 'relative', width: '100px', height: '100px', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#000' }}>
                    {isVideo(url) ? <video src={url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={url} alt="media" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    <button onClick={() => setEditMediaUrls(editMediaUrls.filter((_, index) => index !== i))} style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>×</button>
                  </div>
                ))}
                {newEditMedia.map((file, i) => (
                  <div key={`new-${i}`} style={{ position: 'relative', width: '100px', height: '100px', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#000' }}>
                    <img src={URL.createObjectURL(file)} alt="new media" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button onClick={() => setNewEditMedia(newEditMedia.filter((_, index) => index !== i))} style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>×</button>
                  </div>
                ))}
              </div>
            )}
            
            <label className="btn-secondary" style={{ display: 'inline-block', cursor: 'pointer', padding: '0.3rem 0.8rem', fontSize: '0.875rem' }}>
              <input 
                type="file" 
                accept="image/*,video/*" 
                multiple 
                style={{ display: 'none' }}
                onChange={e => {
                  if (e.target.files) {
                    const files = Array.from(e.target.files);
                    const totalAllowed = 4 - editMediaUrls.length;
                    setNewEditMedia([...newEditMedia, ...files].slice(0, totalAllowed));
                  }
                }}
              />
              📎 Add Media
            </label>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
            <button className="btn-secondary" onClick={() => { setIsEditing(false); setEditContent(post.content); setEditMediaUrls(post.mediaUrls || []); setNewEditMedia([]); }} disabled={isUpdating}>Cancel</button>
            <button className="btn-primary" onClick={handleUpdatePost} disabled={isUpdating || (!editContent.trim() && editMediaUrls.length === 0 && newEditMedia.length === 0)}>
              {isUpdating ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <p style={{ whiteSpace: 'pre-wrap', marginBottom: 'var(--space-4)' }}>{post.content}</p>
      )}

      {/* Media */}
      {post.mediaUrls && post.mediaUrls.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: post.mediaUrls.length === 1 ? '1fr' : '1fr 1fr', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
          {post.mediaUrls.map((url, index) => (
            <div key={index} style={{ width: '100%', maxHeight: '400px', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#000', cursor: 'zoom-in' }} onClick={() => { handleInteractionClick(); setExpandedMediaUrl(url); }}>
              {isVideo(url) ? (
                <video src={url} controls style={{ width: '100%', height: '100%', objectFit: 'contain' }} onClick={e => e.stopPropagation()} />
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Post media ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: 'var(--space-4)', borderTop: '1px solid var(--border-light)', paddingTop: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
        <button 
          onClick={handleLike} 
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', background: 'transparent', border: 'none', cursor: 'pointer', color: isLiked ? 'var(--accent-color)' : 'var(--text-primary)', fontWeight: isLiked ? 'bold' : 'normal' }}
        >
          {isLiked ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
          )} 
          {likesCount}
        </button>
        <button 
          onClick={() => { handleInteractionClick(); toggleComments(); }}
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg> {commentsCount}
        </button>
        <button 
          onClick={handleShare}
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
        </button>
        <button 
          onClick={() => setShowRepostModal(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
        </button>
        <button 
          onClick={handleSave}
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', background: 'transparent', border: 'none', cursor: 'pointer', color: isSaved ? 'var(--accent-color)' : 'var(--text-primary)' }}
        >
          {isSaved ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
          )}
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border-light)' }}>
          {loadingComments ? (
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Loading comments...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
              {comments.length === 0 ? (
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>No comments yet. Be the first!</p>
              ) : (
                comments.map(comment => (
                  <CommentItem key={comment.id} comment={comment} currentUserId={user?.uid} onDelete={() => comment.id && handleDeleteComment(comment.id)} />
                ))
              )}
            </div>
          )}
          
          {user && (
            <form onSubmit={submitComment} style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <input 
                type="text" 
                className="input-field" 
                placeholder="Write a comment..." 
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                style={{ flex: 1, padding: '0.5rem' }}
              />
              <button type="submit" className="btn-primary" disabled={submittingComment || !newComment.trim()} style={{ padding: '0.5rem 1rem' }}>
                Post
              </button>
            </form>
          )}
        </div>
      )}

      {/* Media Modal */}
      {expandedMediaUrl && typeof document !== 'undefined' && createPortal(
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.9)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out' }}
          onClick={() => setExpandedMediaUrl(null)}
        >
          {isVideo(expandedMediaUrl) ? (
            <video src={expandedMediaUrl} controls autoPlay style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain' }} onClick={e => e.stopPropagation()} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={expandedMediaUrl} alt="Expanded media" style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', borderRadius: 'var(--radius-lg)' }} />
          )}
        </div>,
        document.body
      )}

      {/* Repost Modal */}
      {showRepostModal && typeof document !== 'undefined' && createPortal(
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setShowRepostModal(false)}
        >
          <div className="glass-panel" style={{ width: '400px', maxWidth: '90%', background: 'var(--bg-secondary)', padding: 'var(--space-5)', borderRadius: 'var(--radius-lg)' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ margin: 0, marginBottom: 'var(--space-4)', fontSize: '1.25rem' }}>Repost</h2>
            <textarea 
              className="input-field" 
              placeholder="Add your thoughts (optional)..." 
              value={repostContent}
              onChange={e => setRepostContent(e.target.value)}
              rows={4}
              style={{ width: '100%', marginBottom: 'var(--space-4)' }}
            />
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowRepostModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleRepost}>Repost</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Stats Modal */}
      {showStatsModal && typeof document !== 'undefined' && createPortal(
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setShowStatsModal(false)}
        >
          <div className="glass-panel" style={{ width: '350px', maxWidth: '90%', background: 'var(--bg-secondary)', padding: 'var(--space-5)', borderRadius: 'var(--radius-lg)' }} onClick={e => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 'var(--space-4)' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Post Insights</h2>
              <button className="btn-secondary" onClick={() => setShowStatsModal(false)} style={{ padding: '0.2rem 0.6rem' }}>Close</button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Views</span>
                <span style={{ fontWeight: 'bold' }}>{post.viewsCount || 0}</span>
              </div>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Clicks</span>
                <span style={{ fontWeight: 'bold' }}>{post.clicksCount || 0}</span>
              </div>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Likes</span>
                <span style={{ fontWeight: 'bold' }}>{post.likesCount || 0}</span>
              </div>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Comments</span>
                <span style={{ fontWeight: 'bold' }}>{post.commentsCount || 0}</span>
              </div>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Shares</span>
                <span style={{ fontWeight: 'bold' }}>{post.sharesCount || 0}</span>
              </div>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Reposts</span>
                <span style={{ fontWeight: 'bold' }}>{post.repostsCount || 0}</span>
              </div>
              <div className="flex-between">
                <span style={{ color: 'var(--text-muted)' }}>Saves</span>
                <span style={{ fontWeight: 'bold' }}>{post.savesCount || 0}</span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// Subcomponent for individual comment to fetch author info
function CommentItem({ comment, currentUserId, onDelete }: { comment: Comment, currentUserId?: string, onDelete: () => void }) {
  const [author, setAuthor] = useState<UserProfile | null>(null);

  useEffect(() => {
    getUserProfile(comment.authorUid).then(profile => {
      if (profile) setAuthor(profile);
    });
  }, [comment.authorUid]);

  return (
    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
      {author?.photoURL ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={author.photoURL} alt="Avatar" style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }} />
        </>
      ) : (
        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 'bold' }}>
          {author?.displayName?.charAt(0) || 'U'}
        </div>
      )}
      <div style={{ flex: 1, background: 'var(--bg-tertiary)', padding: 'var(--space-2)', borderRadius: 'var(--radius-md)' }}>
        <div className="flex-between">
          <span style={{ fontWeight: 'bold', fontSize: '0.875rem' }}>{author?.username ? `@${author.username}` : author?.displayName || 'Loading...'}</span>
          {currentUserId === comment.authorUid && (
            <button onClick={onDelete} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem' }}>×</button>
          )}
        </div>
        <div style={{ fontSize: '0.875rem' }}>{comment.content}</div>
      </div>
    </div>
  );
}
