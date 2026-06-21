import { collection, doc, writeBatch, getDocs, query, orderBy, updateDoc, where } from 'firebase/firestore';
import { db } from '../config';

export interface AppNotification {
  id?: string;
  recipientUid: string;
  senderUid: string;
  type: 'follow' | 'like' | 'comment' | 'repost';
  postId?: string;
  read: boolean;
  createdAt: Date;
}

export const getNotifications = async (userId: string): Promise<AppNotification[]> => {
  const notifRef = collection(db, `users/${userId}/notifications`);
  const q = query(notifRef, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  
  return snap.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
    };
  }) as AppNotification[];
};

export const markAsRead = async (userId: string, notificationId: string) => {
  const notifRef = doc(db, `users/${userId}/notifications`, notificationId);
  await updateDoc(notifRef, { read: true });
};

export const markAllAsRead = async (userId: string) => {
  const notifRef = collection(db, `users/${userId}/notifications`);
  const q = query(notifRef, where('read', '==', false));
  const snap = await getDocs(q);
  
  if (snap.empty) return;
  
  const batch = writeBatch(db);
  snap.docs.forEach(docSnap => {
    batch.update(docSnap.ref, { read: true });
  });
  
  await batch.commit();
};

export const getUnreadCount = async (userId: string): Promise<number> => {
  const notifRef = collection(db, `users/${userId}/notifications`);
  const q = query(notifRef, where('read', '==', false));
  // In a real large-scale app, we might use count() aggregation, but getDocs is fine here
  const snap = await getDocs(q);
  return snap.size;
};
