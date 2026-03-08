import React from 'react';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  BookOpen, 
  Target, 
  Award, 
  Settings, 
  LogOut, 
  Brain,
  Zap,
  Sparkles,
  ShieldCheck,
  FileText,
  ListTodo,
  Calendar,
  Coffee,
  Eye
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  activePage: string;
  onPageChange: (page: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, onPageChange }) => {
  const { mode, setMode } = useTheme();
  const { user, logout } = useAuth();

  const menuItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Command Center' },
    { id: 'courses', icon: BookOpen, label: 'Learning Path' },
    { id: 'skills', icon: Target, label: 'Skill Map' },
    { id: 'certificates', icon: Award, label: 'Achievements' },
    { id: 'summarizer', icon: FileText, label: 'AI Summarizer' },
    { id: 'tasks', icon: ListTodo, label: 'Task Board' },
    { id: 'planner', icon: Calendar, label: 'Study Planner' },
    { id: 'resources', icon: BookOpen, label: 'Resources' },
    { id: 'integrity', icon: ShieldCheck, label: 'AI Integrity' },
  ];

  if (user?.role === 'admin' || user?.role === 'mentor') {
    menuItems.push({ id: 'mentor', icon: Sparkles, label: 'Mentor Console' });
  }

  const modes = [
    { id: 'normal', icon: Sparkles, label: 'Normal', color: 'text-neon-blue' },
    { id: 'focus', icon: Eye, label: 'Focus', color: 'text-neon-purple' },
    { id: 'calm', icon: Coffee, label: 'Calm', color: 'text-neon-teal' },
  ] as const;

  return (
    <div className="w-64 h-screen border-r border-white/5 flex flex-col p-6 sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-12 px-2">
        <div className="w-10 h-10 bg-gradient-to-br from-neon-blue to-neon-purple rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(79,140,255,0.3)]">
          <Brain className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-black tracking-tighter text-white">SkillSense</h1>
          <div className="flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-neon-teal" />
            <span className="text-[10px] font-bold text-neon-teal uppercase tracking-widest">AI OS</span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-2">
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-4 px-2">Navigation</p>
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onPageChange(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all group relative ${
              activePage === item.id 
                ? 'bg-white/5 text-white' 
                : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
            }`}
          >
            {activePage === item.id && (
              <motion.div 
                layoutId="activeNav"
                className="absolute left-0 w-1 h-6 bg-neon-blue rounded-full"
              />
            )}
            <item.icon className={`w-5 h-5 transition-colors ${activePage === item.id ? 'text-neon-blue' : 'group-hover:text-neon-blue'}`} />
            <span className="text-sm font-bold">{item.label}</span>
          </button>
        ))}

        <div className="pt-8 space-y-4">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] px-2">Learning Mode</p>
          <div className="grid grid-cols-1 gap-1 px-2">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all ${
                  mode === m.id 
                    ? 'bg-white/10 text-white' 
                    : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                }`}
              >
                <m.icon className={`w-4 h-4 ${mode === m.id ? m.color : ''}`} />
                <span className="text-xs font-bold">{m.label}</span>
                {mode === m.id && (
                  <div className={`w-1.5 h-1.5 rounded-full ml-auto ${m.color.replace('text-', 'bg-')}`} />
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Bottom Section */}
      <div className="mt-auto pt-6 space-y-4">
        {/* XP Card */}
        <div className="p-4 glass rounded-2xl border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Level 12</span>
            <span className="text-[10px] font-bold text-neon-purple uppercase">2,450 XP</span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: '65%' }}
              className="h-full bg-gradient-to-r from-neon-blue to-neon-purple"
            />
          </div>
          <p className="text-[9px] text-slate-500 mt-2 text-center font-medium">550 XP to Level 13</p>
        </div>

        <div className="space-y-1">
          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-slate-500 hover:text-white hover:bg-white/5 transition-all">
            <Settings className="w-5 h-5" />
            <span className="text-sm font-bold">Settings</span>
          </button>
          <button 
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-red-400/70 hover:text-red-400 hover:bg-red-400/5 transition-all"
          >
            <LogOut className="w-5 h-5" />
            <span className="text-sm font-bold">Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
};
