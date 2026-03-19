import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { setTenantId as setApiTenantId } from '@/api/client';

interface AuthContextType {
  user: User | null;
  tenantId: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function checkAllowlistAndBootstrap(user: User): Promise<string> {
  const email = user.email?.toLowerCase();
  if (!email) {
    await firebaseSignOut(auth);
    throw new Error('No email associated with this account.');
  }

  // Check allowlist
  const allowlistSnap = await getDoc(doc(db, 'allowlist', email));
  if (!allowlistSnap.exists() || !allowlistSnap.data()?.approved) {
    await firebaseSignOut(auth);
    throw new Error('Access denied. Your email is not on the beta allowlist.');
  }

  // Check/create user doc
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    return userSnap.data().tenantId as string;
  }

  // First login — bootstrap user + tenant
  const tenantId = `t_${user.uid}`;
  const now = new Date().toISOString();

  await setDoc(doc(db, 'tenants', tenantId), {
    id: tenantId,
    name: `${user.displayName || 'User'}'s Workspace`,
    ownerUid: user.uid,
    plan: 'beta',
    createdAt: now,
    updatedAt: now,
  });

  await setDoc(userRef, {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    tenantId,
    role: 'owner',
    createdAt: now,
    updatedAt: now,
  });

  return tenantId;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        // Load tenantId from user doc on page refresh
        try {
          const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userSnap.exists()) {
            setTenantId(userSnap.data().tenantId as string);
          } else {
            setTenantId(null);
          }
        } catch {
          setTenantId(null);
        }
      } else {
        setUser(null);
        setTenantId(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Sync tenantId to API module so all requests use it
  useEffect(() => {
    setApiTenantId(tenantId);
  }, [tenantId]);

  const signInWithGoogle = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const tid = await checkAllowlistAndBootstrap(result.user);
    setTenantId(tid);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setTenantId(null);
  }, []);

  // Memoize the context value so consumers only re-render when
  // user, tenantId, or loading actually change — not on every
  // AuthProvider render (which would cascade through ProtectedRoute
  // and potentially cause child components to remount).
  const value = useMemo(
    () => ({ user, tenantId, loading, signInWithGoogle, signOut }),
    [user, tenantId, loading, signInWithGoogle, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
