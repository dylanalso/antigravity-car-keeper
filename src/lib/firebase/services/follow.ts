import { doc, getDoc, setDoc, deleteDoc, writeBatch, increment } from 'firebase/firestore';
import { db } from '../config';

// Check if currentUser follows targetUser
export const isFollowing = async (currentUid: string, targetUid: string): Promise<boolean> => {
  const followRef = doc(db, 'users', currentUid, 'following', targetUid);
  const snap = await getDoc(followRef);
  return snap.exists();
};

export const followUser = async (currentUid: string, targetUid: string) => {
  if (currentUid === targetUid) return;

  const batch = writeBatch(db);

  // 1. Add to current user's following subcollection
  const currentUserFollowingRef = doc(db, 'users', currentUid, 'following', targetUid);
  batch.set(currentUserFollowingRef, { followedAt: new Date() });

  // 2. Add to target user's followers subcollection
  const targetUserFollowersRef = doc(db, 'users', targetUid, 'followers', currentUid);
  batch.set(targetUserFollowersRef, { followedAt: new Date() });

  // 3. Increment followingCount for current user
  const currentUserRef = doc(db, 'users', currentUid);
  batch.update(currentUserRef, { followingCount: increment(1) });

  // 4. Increment followersCount for target user
  const targetUserRef = doc(db, 'users', targetUid);
  batch.update(targetUserRef, { followersCount: increment(1) });

  // 5. Create Notification
  const notificationRef = doc(db, `users/${targetUid}/notifications`, `follow_${currentUid}`);
  batch.set(notificationRef, {
    recipientUid: targetUid,
    senderUid: currentUid,
    type: 'follow',
    read: false,
    createdAt: new Date()
  });

  await batch.commit();
};

export const unfollowUser = async (currentUid: string, targetUid: string) => {
  if (currentUid === targetUid) return;

  const batch = writeBatch(db);

  // 1. Remove from current user's following subcollection
  const currentUserFollowingRef = doc(db, 'users', currentUid, 'following', targetUid);
  batch.delete(currentUserFollowingRef);

  // 2. Remove from target user's followers subcollection
  const targetUserFollowersRef = doc(db, 'users', targetUid, 'followers', currentUid);
  batch.delete(targetUserFollowersRef);

  // 3. Decrement followingCount for current user
  const currentUserRef = doc(db, 'users', currentUid);
  batch.update(currentUserRef, { followingCount: increment(-1) });

  // 4. Decrement followersCount for target user
  const targetUserRef = doc(db, 'users', targetUid);
  batch.update(targetUserRef, { followersCount: increment(-1) });

  await batch.commit();
};

export const getFollowing = async (currentUid: string): Promise<string[]> => {
  const { collection, getDocs } = await import('firebase/firestore');
  const followingRef = collection(db, 'users', currentUid, 'following');
  const snap = await getDocs(followingRef);
  return snap.docs.map(doc => doc.id);
};

export const getFollowers = async (targetUid: string): Promise<string[]> => {
  const { collection, getDocs } = await import('firebase/firestore');
  const followersRef = collection(db, 'users', targetUid, 'followers');
  const snap = await getDocs(followersRef);
  return snap.docs.map(doc => doc.id);
};
