import { collection, addDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config';

export type FeedPostType = 'VEHICLE_ADDED' | 'MAINTENANCE_ADDED' | 'TODO_ADDED' | 'FUEL_ADDED';

export interface FeedPost {
  id?: string;
  ownerUid: string;
  type: FeedPostType;
  vehicleId: string;
  vehicleName: string;
  referenceId?: string;
  createdAt: string;
  details?: {
    title?: string;
    description?: string;
    cost?: number;
    volume?: number;
  };
}

export const createFeedPost = async (post: Omit<FeedPost, 'id' | 'createdAt'>) => {
  const feedRef = collection(db, 'feed_posts');
  const newPost = {
    ...post,
    createdAt: new Date().toISOString()
  };
  const docRef = await addDoc(feedRef, newPost);
  return { id: docRef.id, ...newPost } as FeedPost;
};

export const getFeedPosts = async (followingUids: string[]): Promise<FeedPost[]> => {
  if (!followingUids || followingUids.length === 0) return [];
  
  const feedRef = collection(db, 'feed_posts');
  
  // Since followingUids can only have up to 30 items for an 'in' query
  const q = query(
    feedRef,
    where('ownerUid', 'in', followingUids.slice(0, 30))
  );
  
  const snap = await getDocs(q);
  const posts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as FeedPost);
  
  // Sort descending by date in memory
  return posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};
