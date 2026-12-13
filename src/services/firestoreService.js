import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';

function assertDb() {
  if (!db) {
    throw new Error('Firestore is not configured. Check your Firebase environment variables.');
  }
}

/**
 * Stores or updates the authenticated user's profile document in Firestore.
 * @param {string} uid
 * @param {{ displayName: string, email: string }} profile
 */
export async function saveUserProfile(uid, { displayName, email }) {
  assertDb();
  const userRef = doc(db, 'users', uid);
  await setDoc(
    userRef,
    {
      uid,
      displayName: displayName || '',
      email: email || '',
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Subscribes to the user's conversations sorted by most recently updated.
 * @param {string} uid
 * @param {(conversations: Array<any>) => void} onData
 * @param {(error: Error) => void} onError
 * @returns {() => void} unsubscribe function
 */
export function subscribeToConversations(uid, onData, onError) {
  assertDb();
  const convsRef = collection(db, 'users', uid, 'conversations');
  const q = query(convsRef, orderBy('updatedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Subscribes to messages inside a specific conversation ordered chronologically.
 * @param {string} uid
 * @param {string} conversationId
 * @param {(messages: Array<any>) => void} onData
 * @param {(error: Error) => void} onError
 * @returns {() => void} unsubscribe function
 */
export function subscribeToMessages(uid, conversationId, onData, onError) {
  assertDb();
  const msgsRef = collection(db, 'users', uid, 'conversations', conversationId, 'messages');
  const q = query(msgsRef, orderBy('createdAt', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Creates a new conversation document for the user and returns its ID.
 * @param {string} uid
 * @param {string} title
 * @returns {Promise<string>}
 */
export async function createConversation(uid, title = 'New Chat') {
  assertDb();
  const convsRef = collection(db, 'users', uid, 'conversations');
  const docRef = await addDoc(convsRef, {
    userId: uid,
    title: title.slice(0, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Updates a conversation's title and/or updatedAt timestamp.
 * @param {string} uid
 * @param {string} conversationId
 * @param {{ title?: string }} updates
 */
export async function updateConversationMeta(uid, conversationId, updates = {}) {
  assertDb();
  const convRef = doc(db, 'users', uid, 'conversations', conversationId);
  const payload = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.title === 'string' && updates.title.trim()) {
    payload.title = updates.title.trim().slice(0, 120);
  }
  await updateDoc(convRef, payload);
}

/**
 * Adds a message to a conversation and updates the conversation's updatedAt timestamp.
 * @param {string} uid
 * @param {string} conversationId
 * @param {{ role: 'user' | 'assistant', content: string }} message
 * @returns {Promise<string>}
 */
export async function addMessageToConversation(uid, conversationId, { role, content }) {
  assertDb();
  const msgsRef = collection(db, 'users', uid, 'conversations', conversationId, 'messages');
  const msgDoc = await addDoc(msgsRef, {
    role,
    content,
    createdAt: serverTimestamp(),
  });

  const convRef = doc(db, 'users', uid, 'conversations', conversationId);
  await updateDoc(convRef, {
    updatedAt: serverTimestamp(),
  });

  return msgDoc.id;
}

/**
 * Deletes a conversation and all of its messages in a batch.
 * @param {string} uid
 * @param {string} conversationId
 */
export async function deleteConversation(uid, conversationId) {
  assertDb();
  const msgsRef = collection(db, 'users', uid, 'conversations', conversationId, 'messages');
  const msgSnapshot = await getDocs(msgsRef);

  const batch = writeBatch(db);
  msgSnapshot.docs.forEach((msgDoc) => {
    batch.delete(msgDoc.ref);
  });

  const convRef = doc(db, 'users', uid, 'conversations', conversationId);
  batch.delete(convRef);
  await batch.commit();
}
