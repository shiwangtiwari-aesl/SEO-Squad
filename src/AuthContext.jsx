import React, { createContext, useContext, useState, useEffect } from 'react';
import { signInWithPopup, signInWithEmailAndPassword, GoogleAuthProvider, signOut, onAuthStateChanged, updatePassword } from 'firebase/auth';
import { auth } from './firebase';
import TEAM from './team';

const AuthContext = createContext(null);
const googleProvider = new GoogleAuthProvider();
// Restrict Google sign-in to aesl.in domain only
googleProvider.setCustomParameters({ hd: 'aesl.in' });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [teamMember, setTeamMember] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        // Match by email from hardcoded team list
        const member = TEAM.find(m => m.email === firebaseUser.email);
        if (member) {
          setTeamMember(member);
        } else if (firebaseUser.email && firebaseUser.email.endsWith('@aesl.in')) {
          // Any @aesl.in user not in the hardcoded list — create profile dynamically
          const name = firebaseUser.displayName || firebaseUser.email.split('@')[0];
          const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
          setTeamMember({
            id: firebaseUser.uid,
            name: name,
            short: initials,
            color: '#5856d6',
            email: firebaseUser.email,
            isManager: false,
          });
        } else {
          // Not an aesl.in email — deny access
          setTeamMember(null);
        }
      } else {
        setUser(null);
        setTeamMember(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const loginWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    // Double-check domain after sign-in
    if (!result.user.email.endsWith('@aesl.in')) {
      await signOut(auth);
      throw new Error('Only @aesl.in accounts are allowed.');
    }
    return result.user;
  };

  const loginWithEmail = async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  };

  const logout = async () => {
    await signOut(auth);
  };

  const changePassword = async (newPassword) => {
    if (user) {
      await updatePassword(user, newPassword);
    }
  };

  return (
    <AuthContext.Provider value={{ user, teamMember, loading, loginWithGoogle, loginWithEmail, logout, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);