import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDNUhhqq62wKweiWyrF7aR7tSUHCULo77I",
  authDomain: "outreachagentics-staging.firebaseapp.com",
  projectId: "outreachagentics-staging",
  storageBucket: "outreachagentics-staging.firebasestorage.app",
  messagingSenderId: "956101910107",
  appId: "1:956101910107:web:5cc35f8008e2367ffda97e",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
