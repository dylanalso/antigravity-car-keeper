"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { getPostById, Post } from '@/lib/firebase/services/post';
import PostCard from '@/components/PostCard';
import Link from 'next/link';

export default function PostPage() {
  const params = useParams();
  const id = params.id as string;
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      getPostById(id)
        .then(data => {
          setPost(data);
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [id]);

  if (loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading post...</p></div>;
  }

  if (!post) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Post not found</h2>
        <p>This post may have been deleted or is private.</p>
        <Link href="/explore" className="btn-primary" style={{ marginTop: 'var(--space-4)', textDecoration: 'none' }}>
          Back to Explore
        </Link>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <Link href="/explore" style={{ color: 'var(--text-muted)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
          <span>←</span> Back
        </Link>
      </div>
      <PostCard post={post} onDelete={() => window.location.href = '/explore'} />
    </div>
  );
}
