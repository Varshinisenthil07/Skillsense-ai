import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { auth, db } from '../firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  User as FirebaseUser
} from 'firebase/auth';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (role?: 'student' | 'mentor') => Promise<void>;
  loginManual: (email: string, password: string, role?: 'student' | 'mentor') => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<'student' | 'mentor'>('student');

  useEffect(() => {
    // Check for existing session in localStorage
    const savedUser = localStorage.getItem('skillsense_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error("Failed to parse saved user", e);
      }
    }
    setLoading(false);
  }, []);

  const login = async (role: 'student' | 'mentor' = 'student') => {
    // For Google login in this environment, we'll simulate it using the local backend
    // since we don't have valid Firebase keys for the remixed project.
    setSelectedRole(role);
    try {
      // In a real app, this would be a redirect or popup to Google
      // Here we'll use a placeholder email for the "Google" simulation
      const email = `google_user_${Math.random().toString(36).substring(7)}@gmail.com`;
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Login failed');
      }
      
      const userData = await response.json();
      setUser(userData);
      localStorage.setItem('skillsense_user', JSON.stringify(userData));
    } catch (error) {
      console.error("Login failed:", error);
      throw error;
    }
  };

  const loginManual = async (email: string, password: string, role: 'student' | 'mentor' = 'student') => {
    setSelectedRole(role);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Login failed');
      }
      
      const userData = await response.json();
      setUser(userData);
      localStorage.setItem('skillsense_user', JSON.stringify(userData));
    } catch (error) {
      console.error("Manual login failed:", error);
      throw error;
    }
  };

  const logout = async () => {
    setUser(null);
    localStorage.removeItem('skillsense_user');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginManual, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
