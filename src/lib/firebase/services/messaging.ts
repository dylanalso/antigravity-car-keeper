import { collection, doc, addDoc, setDoc, query, where, orderBy, getDocs, getDoc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../config';

export interface Conversation {
  id?: string;
  participants: string[];
  lastMessage?: string;
  updatedAt?: any;
}

export interface Message {
  id?: string;
  senderId: string;
  text: string;
  createdAt: any;
}

// Start or get existing conversation
export const getConversation = async (conversationId: string): Promise<Conversation | null> => {
  const docRef = doc(db, 'conversations', conversationId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() } as Conversation;
  }
  return null;
};

export const getOrCreateConversation = async (uid1: string, uid2: string): Promise<string> => {
  const conversationsRef = collection(db, 'conversations');
  
  // We cannot use 'array-contains-all' easily or multiple 'array-contains' in Firestore natively,
  // so we create a deterministic composite ID for 1-on-1 chats.
  const conversationId = [uid1, uid2].sort().join('_');
  
  const conversationDocRef = doc(db, 'conversations', conversationId);
  
  // Check if it exists. We could use getDoc, but setDoc with merge:true is safe.
  await setDoc(conversationDocRef, {
    participants: [uid1, uid2],
  }, { merge: true });
  
  return conversationId;
};

// Send a message
export const sendMessage = async (conversationId: string, senderId: string, text: string) => {
  const conversationRef = doc(db, 'conversations', conversationId);
  const messagesRef = collection(conversationRef, 'messages');
  
  const messageData = {
    senderId,
    text,
    createdAt: serverTimestamp()
  };
  
  await addDoc(messagesRef, messageData);
  
  // Update last message in the conversation
  await updateDoc(conversationRef, {
    lastMessage: text,
    updatedAt: serverTimestamp()
  });
};

// Listen to conversations for a user
export const subscribeToConversations = (uid: string, callback: (conversations: Conversation[]) => void) => {
  const conversationsRef = collection(db, 'conversations');
  const q = query(
    conversationsRef,
    where('participants', 'array-contains', uid),
    orderBy('updatedAt', 'desc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const convos = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Conversation[];
    callback(convos);
  });
};

// Listen to messages in a conversation
export const subscribeToMessages = (conversationId: string, callback: (messages: Message[]) => void) => {
  const messagesRef = collection(db, 'conversations', conversationId, 'messages');
  const q = query(messagesRef, orderBy('createdAt', 'asc'));
  
  return onSnapshot(q, (snapshot) => {
    const msgs = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Message[];
    callback(msgs);
  });
};
