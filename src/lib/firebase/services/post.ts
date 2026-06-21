import { collection, doc, getDoc, getDocs, query, updateDoc, where, addDoc, deleteDoc, orderBy, limit, writeBatch, increment } from 'firebase/firestore';
import { db } from '../config';

export interface Post {
  id?: string;
  authorUid: string;
  content: string;
  mediaUrls?: string[]; // URLs for photos or videos
  isPublic: boolean;
  createdAt: Date;
  likesCount: number;
  commentsCount: number;
  isEdited?: boolean;
  viewsCount?: number;
  clicksCount?: number;
  sharesCount?: number;
  repostsCount?: number;
  savesCount?: number;
  repostOfId?: string;
}

export interface Comment {
  id?: string;
  postId: string;
  authorUid: string;
  content: string;
  createdAt: Date;
}

// ====================
// Posts
// ====================

export const addPost = async (postData: Omit<Post, 'id' | 'likesCount' | 'commentsCount' | 'viewsCount' | 'clicksCount' | 'sharesCount' | 'repostsCount' | 'savesCount'>) => {
  const postsRef = collection(db, 'posts');
  const docRef = await addDoc(postsRef, {
    ...postData,
    likesCount: 0,
    commentsCount: 0,
    viewsCount: 0,
    clicksCount: 0,
    sharesCount: 0,
    repostsCount: 0,
    savesCount: 0
  });
  return docRef.id;
};

export const getPostById = async (postId: string): Promise<Post | null> => {
  const postRef = doc(db, 'posts', postId);
  const snap = await getDoc(postRef);
  if (snap.exists()) {
    const data = snap.data();
    return { id: snap.id, ...data, createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt) } as Post;
  }
  return null;
};

export const getPostsByUser = async (uid: string): Promise<Post[]> => {
  const postsRef = collection(db, 'posts');
  const q = query(postsRef, where('authorUid', '==', uid));
  const snap = await getDocs(q);
  const posts = snap.docs.map(doc => {
    const data = doc.data();
    return { id: doc.id, ...data, createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt) };
  }) as Post[];
  
  // Sort in memory by date descending (to avoid composite index requirement for MVP)
  return posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const getExplorePosts = async (limitCount: number = 50): Promise<Post[]> => {
  const postsRef = collection(db, 'posts');
  // Fetch only public posts
  const q = query(
    postsRef, 
    where('isPublic', '==', true)
  );
  
  const snap = await getDocs(q);
  const posts = snap.docs.map(doc => {
    const data = doc.data();
    return { id: doc.id, ...data, createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt) };
  }) as Post[];
  
  // Sort in memory
  return posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, limitCount);
};

export const updatePost = async (postId: string, data: Partial<Omit<Post, 'id' | 'authorUid' | 'createdAt' | 'likesCount' | 'commentsCount'>>) => {
  const postRef = doc(db, 'posts', postId);
  await updateDoc(postRef, data);
};

export const deletePost = async (postId: string) => {
  // Ideally, you'd also delete comments and likes subcollections or trigger a Cloud Function to clean them up.
  // For MVP, we'll delete the main post doc.
  const postRef = doc(db, 'posts', postId);
  await deleteDoc(postRef);
};

// ====================
// Likes
// ====================

export const toggleLike = async (postId: string, userId: string): Promise<boolean> => {
  const likeRef = doc(db, `posts/${postId}/likes`, userId);
  const postRef = doc(db, 'posts', postId);
  
  const [likeSnap, postSnap] = await Promise.all([getDoc(likeRef), getDoc(postRef)]);
  const batch = writeBatch(db);
  
  let isLiked = false;

  if (likeSnap.exists()) {
    // Unlike
    batch.delete(likeRef);
    batch.update(postRef, { likesCount: increment(-1) });
    isLiked = false;
  } else {
    // Like
    batch.set(likeRef, { createdAt: new Date() });
    batch.update(postRef, { likesCount: increment(1) });
    isLiked = true;
    
    // Notification
    if (postSnap.exists()) {
      const postData = postSnap.data();
      if (postData.authorUid !== userId) {
        const notifRef = doc(db, `users/${postData.authorUid}/notifications`, `like_${postId}_${userId}`);
        batch.set(notifRef, {
          recipientUid: postData.authorUid,
          senderUid: userId,
          type: 'like',
          postId,
          read: false,
          createdAt: new Date()
        });
      }
    }
  }
  
  await batch.commit();
  return isLiked;
};

export const checkIfLiked = async (postId: string, userId: string): Promise<boolean> => {
  const likeRef = doc(db, `posts/${postId}/likes`, userId);
  const snap = await getDoc(likeRef);
  return snap.exists();
};

// ====================
// Comments
// ====================

export const addComment = async (postId: string, authorUid: string, content: string) => {
  const commentsRef = collection(db, `posts/${postId}/comments`);
  const postRef = doc(db, 'posts', postId);
  
  const postSnap = await getDoc(postRef);
  const batch = writeBatch(db);
  
  const newCommentRef = doc(commentsRef);
  const commentData = {
    postId,
    authorUid,
    content,
    createdAt: new Date()
  };
  
  batch.set(newCommentRef, commentData);
  batch.update(postRef, { commentsCount: increment(1) });
  
  if (postSnap.exists()) {
    const postData = postSnap.data();
    if (postData.authorUid !== authorUid) {
      const notifRef = doc(db, `users/${postData.authorUid}/notifications`, `comment_${newCommentRef.id}`);
      batch.set(notifRef, {
        recipientUid: postData.authorUid,
        senderUid: authorUid,
        type: 'comment',
        postId,
        read: false,
        createdAt: new Date()
      });
    }
  }
  
  await batch.commit();
  return { id: newCommentRef.id, ...commentData } as Comment;
};

export const getComments = async (postId: string): Promise<Comment[]> => {
  const commentsRef = collection(db, `posts/${postId}/comments`);
  const snap = await getDocs(commentsRef);
  const comments = snap.docs.map(doc => {
    const data = doc.data();
    return { id: doc.id, ...data, createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt) };
  }) as Comment[];
  
  // Sort oldest to newest
  return comments.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
};

export const deleteComment = async (postId: string, commentId: string) => {
  const commentRef = doc(db, `posts/${postId}/comments`, commentId);
  const postRef = doc(db, 'posts', postId);
  
  const batch = writeBatch(db);
  batch.delete(commentRef);
  batch.update(postRef, { commentsCount: increment(-1) });
  
  await batch.commit();
};

// ====================
// Tracking, Saves & Reposts
// ====================

export const toggleSavePost = async (postId: string, userId: string): Promise<boolean> => {
  const saveRef = doc(db, `users/${userId}/savedPosts`, postId);
  const postRef = doc(db, 'posts', postId);
  
  const snap = await getDoc(saveRef);
  const batch = writeBatch(db);
  let isSaved = false;

  if (snap.exists()) {
    batch.delete(saveRef);
    batch.update(postRef, { savesCount: increment(-1) });
    isSaved = false;
  } else {
    batch.set(saveRef, { savedAt: new Date() });
    batch.update(postRef, { savesCount: increment(1) });
    isSaved = true;
  }
  
  await batch.commit();
  return isSaved;
};

export const checkIfSaved = async (postId: string, userId: string): Promise<boolean> => {
  const saveRef = doc(db, `users/${userId}/savedPosts`, postId);
  const snap = await getDoc(saveRef);
  return snap.exists();
};

export const getSavedPosts = async (userId: string): Promise<Post[]> => {
  const savesRef = collection(db, `users/${userId}/savedPosts`);
  const snap = await getDocs(savesRef);
  
  const postIds = snap.docs.map(doc => doc.id);
  if (postIds.length === 0) return [];
  
  const posts: Post[] = [];
  for (const id of postIds) {
    const post = await getPostById(id);
    if (post) posts.push(post);
  }
  return posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const recordView = async (postId: string) => {
  const postRef = doc(db, 'posts', postId);
  await updateDoc(postRef, { viewsCount: increment(1) });
};

export const recordClick = async (postId: string) => {
  const postRef = doc(db, 'posts', postId);
  await updateDoc(postRef, { clicksCount: increment(1) });
};

export const recordShare = async (postId: string) => {
  const postRef = doc(db, 'posts', postId);
  await updateDoc(postRef, { sharesCount: increment(1) });
};

export const repostPost = async (originalPostId: string, authorUid: string, content: string, isPublic: boolean) => {
  const postData = {
    authorUid,
    content,
    isPublic,
    createdAt: new Date(),
    repostOfId: originalPostId,
    likesCount: 0,
    commentsCount: 0,
    viewsCount: 0,
    clicksCount: 0,
    sharesCount: 0,
    repostsCount: 0,
    savesCount: 0
  };
  
  const originalPostRef = doc(db, 'posts', originalPostId);
  const originalPostSnap = await getDoc(originalPostRef);
  
  const batch = writeBatch(db);
  const newPostRef = doc(collection(db, 'posts'));
  
  batch.set(newPostRef, postData);
  batch.update(originalPostRef, { repostsCount: increment(1) });
  
  if (originalPostSnap.exists()) {
    const originalData = originalPostSnap.data();
    if (originalData.authorUid !== authorUid) {
      const notifRef = doc(db, `users/${originalData.authorUid}/notifications`, `repost_${originalPostId}_${authorUid}`);
      batch.set(notifRef, {
        recipientUid: originalData.authorUid,
        senderUid: authorUid,
        type: 'repost',
        postId: originalPostId,
        read: false,
        createdAt: new Date()
      });
    }
  }
  
  await batch.commit();
  return newPostRef.id;
};
