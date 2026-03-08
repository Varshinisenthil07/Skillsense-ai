import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from './Sidebar';
import { AIMentor } from './AIMentor';

export const Layout: React.FC<{ children: React.ReactNode; onPageChange: (page: string) => void; currentPage: string }> = ({ children, onPageChange, currentPage }) => {
  const { user } = useAuth();

  if (!user) return <>{children}</>;

  return (
    <div className="flex h-screen overflow-hidden bg-dark-bg text-slate-200">
      {/* Sidebar */}
      <Sidebar activePage={currentPage} onPageChange={onPageChange} />

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative">
        {/* Ambient Background Glows */}
        <div className="fixed top-0 right-0 w-[500px] h-[500px] bg-neon-blue/5 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="fixed bottom-0 left-0 w-[400px] h-[400px] bg-neon-purple/5 blur-[100px] rounded-full translate-y-1/2 -translate-x-1/2 pointer-events-none" />
        
        <div className="relative z-10">
          {children}
        </div>

        {/* Floating AI Mentor */}
        <AIMentor />
      </main>
    </div>
  );
};
