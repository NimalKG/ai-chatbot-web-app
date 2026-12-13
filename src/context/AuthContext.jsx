import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, isFirebaseConfigured, missingFirebaseEnvVars } from '../firebase/config';
import { saveUserProfile } from '../services/firestoreService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profileTick, setProfileTick] = useState(0);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const ensureConfigured = () => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        `Firebase is not configured. Missing environment variables: ${missingFirebaseEnvVars.join(', ')}`
      );
    }
  };

  const signup = useCallback(async ({ name, email, password }) => {
    ensureConfigured();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
    await updateProfile(credential.user, { displayName: trimmedName });
    // Trigger context consumers to read the updated displayName on the user instance
    setUser(auth.currentUser);
    setProfileTick((t) => t + 1);

    try {
      await saveUserProfile(credential.user.uid, {
        displayName: trimmedName,
        email: trimmedEmail,
      });
    } catch (profileErr) {
      console.warn('Could not persist Firestore user profile during signup:', profileErr);
    }

    return credential.user;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    ensureConfigured();
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return credential.user;
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
  }, []);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!auth?.currentUser) {
      throw new Error('You must be signed in to perform this action.');
    }
    return auth.currentUser.getIdToken(forceRefresh);
  }, []);

  const value = {
    user,
    displayName: user?.displayName || '',
    profileTick,
    loading,
    isAuthenticated: Boolean(user),
    isFirebaseConfigured,
    missingFirebaseEnvVars,
    signup,
    login,
    logout,
    getIdToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
