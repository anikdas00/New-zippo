import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, signInWithGoogleUniversal, signOutUser } from '../firebase';
import { saveLastSignInError, clearLastSignInError, isGoogleCode10Error } from '../utils/authErrorHints';
import { clearGoogleCalendarSession } from '../utils/googleCalendarApi';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  authError: { code?: string; message: string } | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  authError: null,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  clearAuthError: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<{ code?: string; message: string } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        if (!currentUser) {
          clearGoogleCalendarSession();
        }
        setUser(currentUser);
        setLoading(false);
      },
      (error) => {
        console.error('Auth state listener error:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleSignInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithGoogleUniversal();
      clearLastSignInError();
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      const message = err?.message || 'Unable to complete Google Sign-in. Please try again.';
      const rawCode = err?.code ? String(err.code) : undefined;
      const code = isGoogleCode10Error(rawCode, message) ? '10' : rawCode || 'auth/unknown';
      saveLastSignInError(code, message);
      setAuthError({ code, message });
    }
  };

  const handleSignOut = async () => {
    try {
      clearGoogleCalendarSession();
      await signOutUser();
    } catch (err: any) {
      console.error('Sign Out Error:', err);
    }
  };

  const clearAuthError = () => {
    setAuthError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        signInWithGoogle: handleSignInWithGoogle,
        signOut: handleSignOut,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
