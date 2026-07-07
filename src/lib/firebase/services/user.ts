import { doc, getDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  username?: string;
  photoURL: string | null;
  bio: string;
  followersCount: number;
  followingCount: number;
  createdAt: Date;
  isPrivate?: boolean;
  hideFromSearch?: boolean;
  measurementSystem?: 'imperial' | 'metric';
}

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);
  
  if (userSnap.exists()) {
    return userSnap.data() as UserProfile;
  }
  return null;
};

export const updateUserProfile = async (uid: string, data: Partial<UserProfile>) => {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, data);
};

export const checkUsernameAvailable = async (username: string, currentUid: string): Promise<boolean> => {
  if (!username) return false;
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('username', '==', username));
  const snap = await getDocs(q);
  
  // Available if no users have it, or if the only user who has it is the current user
  if (snap.empty) return true;
  if (snap.docs.length === 1 && snap.docs[0].id === currentUid) return true;
  return false;
};

export const uploadProfileImage = async (uid: string, file: File): Promise<string> => {
  const { ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
  const { storage } = await import('../config');
  
  const storageRef = ref(storage, `users/${uid}/profile_${Date.now()}`);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  
  await updateUserProfile(uid, { photoURL: url });
  return url;
};

export const searchUsers = async (searchQuery: string): Promise<UserProfile[]> => {
  const usersRef = collection(db, 'users');
  // Simple prefix search using Firestore on displayName or username.
  // Firestore doesn't easily do OR queries with text prefix, so we'll fetch by displayName for MVP.
  // Or we could fetch all and filter in memory, but that's bad for scaling. Let's just keep displayName search for now,
  // or do a username prefix search. Let's do username prefix search.
  const q = query(
    usersRef, 
    where('username', '>=', searchQuery.toLowerCase()),
    where('username', '<=', searchQuery.toLowerCase() + '\uf8ff')
  );
  
  const snap = await getDocs(q);
  const results = snap.docs.map(doc => doc.data() as UserProfile);
  
  // If we wanted to search both, we'd need two queries or a 3rd party tool like Algolia. 
  // Let's combine with displayName search for better UX
  const q2 = query(
    usersRef, 
    where('displayName', '>=', searchQuery),
    where('displayName', '<=', searchQuery + '\uf8ff')
  );
  const snap2 = await getDocs(q2);
  const results2 = snap2.docs.map(doc => doc.data() as UserProfile);

  // Capitalize the first letter for basic case-insensitive search support (e.g. "brycen" -> "Brycen")
  const capitalizedSearchQuery = searchQuery.charAt(0).toUpperCase() + searchQuery.slice(1);
  let results3: UserProfile[] = [];
  
  if (capitalizedSearchQuery !== searchQuery) {
    const q3 = query(
      usersRef, 
      where('displayName', '>=', capitalizedSearchQuery),
      where('displayName', '<=', capitalizedSearchQuery + '\uf8ff')
    );
    const snap3 = await getDocs(q3);
    results3 = snap3.docs.map(doc => doc.data() as UserProfile);
  }
  
  // Merge and deduplicate
  const allResults = [...results, ...results2, ...results3];
  const uniqueResults = Array.from(new Map(allResults.map(p => [p.uid, p])).values());
  
  return uniqueResults;
};

export const getUserByUsername = async (username: string): Promise<UserProfile | null> => {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('username', '==', username.toLowerCase()));
  const snap = await getDocs(q);
  if (!snap.empty) {
    return snap.docs[0].data() as UserProfile;
  }
  return null;
};
