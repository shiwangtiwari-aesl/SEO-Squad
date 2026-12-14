import React, { createContext, useContext, useState, useEffect } from 'react';
import { signInWithPopup, signInWithEmailAndPassword, GoogleAuthProvider, signOut, onAuthStateChanged, updatePassword } from 'firebase/auth';
import { auth } from './firebase';
import TEAM, { getMemberByEmail } from './team';

const AuthContext = createContext(null);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ hd: 'aesl.in' });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [teamMember, setTeamMember] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fu) => {
      if (fu) {
        setUser(fu);
        const member = getMemberByEmail(fu.email);
        if (member) {
          setTeamMember(member);
        } else if (fu.email && fu.email.toLowerCase().endsWith('@aesl.in')) {
          const emailPrefix = fu.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
          const name = fu.displayName || fu.email.split('@')[0];
          const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
          setTeamMember({ id: emailPrefix, name, short: initials, color: '#5856d6', email: fu.email, level: 'exec', nickname: '' });
        } else {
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
    if (!result.user.email.toLowerCase().endsWith('@aesl.in')) {
      await signOut(auth);
      throw new Error('Only @aesl.in accounts are allowed.');
    }
    return result.user;
  };

  const loginWithEmail = async (email, password) => {
    return (await signInWithEmailAndPassword(auth, email, password)).user;
  };

  const logout = () => signOut(auth);

  const changePassword = async (newPassword) => {
    if (user) await updatePassword(user, newPassword);
  };

  return (
    <AuthContext.Provider value={{ user, teamMember, loading, loginWithGoogle, loginWithEmail, logout, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);