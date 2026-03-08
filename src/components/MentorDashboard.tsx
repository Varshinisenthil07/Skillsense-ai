import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import { collection, query, getDocs, orderBy, limit, where, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import { User, CognitiveMetric, QuizAttempt, IntegrityReport } from '../types';
import { 
  Users, Search, ChevronRight, Brain, Zap, AlertTriangle, 
  Target, BookOpen, Activity, TrendingUp, TrendingDown, ShieldAlert,
  Upload, FileText, Video, Play, Trash2, Plus, PlusCircle, ShieldCheck
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';

export const MentorDashboard: React.FC = () => {
  const [students, setStudents] = useState<User[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
  const [studentMetrics, setStudentMetrics] = useState<CognitiveMetric[]>([]);
  const [studentStats, setStudentStats] = useState<QuizAttempt[]>([]);
  const [studentReports, setStudentReports] = useState<IntegrityReport[]>([]);
  const [studentSessions, setStudentSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // System Metrics state
  const [metrics, setMetrics] = useState({ cpu: 0, memory: 0, dbIo: 0 });
  const [securityAudit, setSecurityAudit] = useState({ activeSessions: 0, unusualActivity: [], threats: 0 });
  const [cohortMetrics, setCohortMetrics] = useState({
    totalStudents: 0,
    activeLearners: 0,
    averageFocusScore: 0,
    aiDependencyLevel: 0
  });
  
  // Settings state
  const [settings, setSettings] = useState({
    integrity_sensitivity: 'Medium',
    cognitive_threshold: '70',
    burnout_sensitivity: 'High',
    difficulty_multiplier: '1.0'
  });

  // Notes & Courses state
  const [notes, setNotes] = useState<any[]>([]);
  const [allAlerts, setAllAlerts] = useState<any[]>([]);
  const [allSessions, setAllSessions] = useState<any[]>([]);
  const [newNote, setNewNote] = useState({ title: '', content: '' });
  const [newCourse, setNewCourse] = useState({ 
    title: '', 
    description: '', 
    category: 'AI Engineer', 
    difficulty: 'Intermediate',
    modules: [{ title: '', content: '', type: 'notes' }] 
  });
  const [isUploading, setIsUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadType, setUploadType] = useState<'note' | 'video' | 'pdf'>('note');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [usersRes, notesRes, alertsRes, settingsRes, metricsRes, auditRes, sessionsRes, cohortRes] = await Promise.all([
          fetch('/api/users'),
          fetch('/api/notes'),
          fetch('/api/mentor/all-alerts'),
          fetch('/api/mentor/settings'),
          fetch('/api/mentor/system-metrics'),
          fetch('/api/mentor/security-audit'),
          fetch('/api/mentor/all-sessions'),
          fetch('/api/mentor/cohort-metrics')
        ]);

        if (usersRes.ok) setStudents(await usersRes.json());
        if (notesRes.ok) setNotes(await notesRes.json());
        if (alertsRes.ok) setAllAlerts(await alertsRes.json());
        if (settingsRes.ok) setSettings(await settingsRes.json());
        if (metricsRes.ok) setMetrics(await metricsRes.json());
        if (auditRes.ok) setSecurityAudit(await auditRes.json());
        if (sessionsRes.ok) setAllSessions(await sessionsRes.json());
        if (cohortRes.ok) setCohortMetrics(await cohortRes.json());
      } catch (error) {
        console.error("Error fetching mentor data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    // Real-time metrics simulation
    const metricsInterval = setInterval(async () => {
      try {
        const res = await fetch('/api/mentor/system-metrics');
        if (res.ok) setMetrics(await res.json());
      } catch (e) {}
    }, 5000);

    return () => clearInterval(metricsInterval);
  }, []);

  const updateSettings = async (newSettings: any) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    try {
      await fetch('/api/mentor/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: updated })
      });
    } catch (error) {
      console.error("Error updating settings:", error);
    }
  };

  const fetchNotes = async () => {
    try {
      const response = await fetch('/api/notes');
      if (response.ok) {
        const data = await response.json();
        setNotes(data);
      }
    } catch (error) {
      console.error("Error fetching notes:", error);
    }
  };

  const fetchAlerts = async () => {
    try {
      const response = await fetch('/api/mentor/all-alerts');
      if (response.ok) {
        const data = await response.json();
        setAllAlerts(data);
      }
    } catch (error) {
      console.error("Error fetching alerts:", error);
    }
  };
  const handleUploadNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.title || !newNote.content) return;
    setIsUploading(true);
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newNote,
          mentorId: 1, // Placeholder for demo
          mentorName: 'Mentor'
        })
      });
      if (response.ok) {
        setNewNote({ title: '', content: '' });
        fetchNotes();
      }
    } catch (error) {
      console.error("Error uploading note:", error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      const response = await fetch(`/api/notes/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        fetchNotes();
      }
    } catch (error) {
      console.error("Error deleting note:", error);
    }
  };

  useEffect(() => {
    if (!selectedStudent) return;

    const fetchStudentData = async () => {
      try {
        // Fetch analytics (includes metrics and quiz stats)
        const analyticsRes = await fetch(`/api/analytics/${selectedStudent.id}`);
        if (analyticsRes.ok) {
          const analyticsData = await analyticsRes.json();
          setStudentMetrics(analyticsData.metrics || []);
          setStudentStats(analyticsData.quizStats || []);
        }

        // Fetch integrity reports
        const reportsRes = await fetch(`/api/integrity_reports/${selectedStudent.id}`);
        if (reportsRes.ok) {
          const reportsData = await reportsRes.json();
          setStudentReports(reportsData || []);
        }

        // Fetch sessions (recordings)
        const sessionsRes = await fetch(`/api/sessions/${selectedStudent.id}`);
        if (sessionsRes.ok) {
          const sessionsData = await sessionsRes.json();
          setStudentSessions(sessionsData || []);
        }
      } catch (error) {
        console.error("Error fetching student data:", error);
      }
    };
    fetchStudentData();
  }, [selectedStudent]);

  const handleUploadCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourse.title || !newCourse.description) return;
    setIsUploading(true);
    try {
      const response = await fetch('/api/mentor/upload-course', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCourse)
      });
      if (response.ok) {
        setNewCourse({ title: '', description: '', category: 'AI Engineer', difficulty: 'Intermediate', modules: [{ title: '', content: '', type: 'notes' }] });
        alert("Course uploaded successfully!");
      }
    } catch (error) {
      console.error("Error uploading course:", error);
    } finally {
      setIsUploading(false);
    }
  };

  const addModuleToNewCourse = () => {
    setNewCourse({
      ...newCourse,
      modules: [...newCourse.modules, { title: '', content: '', type: 'notes' }]
    });
  };

  const updateModuleInNewCourse = (index: number, field: string, value: string) => {
    const updatedModules = [...newCourse.modules];
    updatedModules[index] = { ...updatedModules[index], [field]: value };
    setNewCourse({ ...newCourse, modules: updatedModules });
  };

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const COLORS = ['#4f46e5', '#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706'];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-20">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold">Mentor Intelligence</h1>
          <p className="text-slate-500">Analyze student cognitive states and learning progress across the platform.</p>
        </div>
        <button 
          onClick={() => setShowUploadModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
        >
          <Upload className="w-4 h-4" />
          Upload Content
        </button>
      </header>

      {/* Upload Modal */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                    <Upload className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold">Upload Student Content</h3>
                </div>
                <button 
                  onClick={() => setShowUploadModal(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <Trash2 className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="grid grid-cols-3 gap-3">
                  {(['note', 'video', 'pdf'] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setUploadType(type)}
                      className={`py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                        uploadType === type 
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100' 
                          : 'bg-white border-slate-200 text-slate-500 hover:border-indigo-200'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Title</label>
                    <input 
                      type="text"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                      placeholder="Enter content title..."
                    />
                  </div>

                  {uploadType === 'note' ? (
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Content (Markdown)</label>
                      <textarea 
                        rows={6}
                        className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                        placeholder="Enter note content..."
                        onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Select File</label>
                      <div className="relative group">
                        <input 
                          type="file"
                          accept={uploadType === 'video' ? 'video/*' : '.pdf'}
                          onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center group-hover:border-indigo-400 transition-colors">
                          <Plus className="w-8 h-8 text-slate-300 mx-auto mb-2 group-hover:text-indigo-400 transition-colors" />
                          <p className="text-xs font-bold text-slate-500">
                            {uploadFile ? uploadFile.name : `Click or drag ${uploadType} here`}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button 
                  onClick={async () => {
                    if (!uploadTitle) return alert("Please enter a title");
                    setIsUploading(true);
                    try {
                      let fileUrl = '';
                      if (uploadType !== 'note' && uploadFile) {
                        const formData = new FormData();
                        formData.append('file', uploadFile);
                        const res = await fetch('/api/mentor/upload', {
                          method: 'POST',
                          body: formData
                        });
                        const data = await res.json();
                        fileUrl = data.fileUrl;
                      }

                      // Create the content entry
                      if (uploadType === 'note') {
                        await handleUploadNote({ preventDefault: () => {} } as any);
                      } else {
                        // Logic for video/pdf content entry
                        await fetch('/api/notes', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            title: uploadTitle,
                            content: `[View ${uploadType}](${fileUrl})`,
                            mentor_id: 1,
                            mentor_name: 'Mentor'
                          })
                        });
                        const notesRes = await fetch('/api/notes');
                        if (notesRes.ok) setNotes(await notesRes.json());
                      }
                      
                      setShowUploadModal(false);
                      setUploadTitle('');
                      setUploadFile(null);
                    } catch (e) {
                      console.error(e);
                    } finally {
                      setIsUploading(false);
                    }
                  }}
                  disabled={isUploading}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isUploading ? <Activity className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Confirm Upload
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cohort Overview & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text"
                placeholder="Search students..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {filteredStudents.map((student) => (
                <button
                  key={student.id}
                  onClick={() => setSelectedStudent(student)}
                  className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all ${
                    selectedStudent?.id === student.id 
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' 
                      : 'hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                    selectedStudent?.id === student.id ? 'bg-white/20' : 'bg-slate-100'
                  }`}>
                    {student.name.charAt(0)}
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{student.name}</p>
                    <p className={`text-[10px] font-black uppercase tracking-widest truncate ${
                      selectedStudent?.id === student.id ? 'text-indigo-100' : 'text-slate-400'
                    }`}>
                      {student.role}
                    </p>
                  </div>
                  <ChevronRight className={`w-4 h-4 ${selectedStudent?.id === student.id ? 'opacity-100' : 'opacity-0'}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="bg-indigo-600 p-6 rounded-3xl text-white shadow-lg shadow-indigo-100">
            <div className="flex items-center gap-3 mb-4">
              <Users className="w-6 h-6 opacity-50" />
              <h4 className="font-bold">Cohort Overview</h4>
            </div>
            <div className="grid grid-cols-2 gap-y-6 gap-x-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200">Total Students</p>
                <p className="text-2xl font-black">{cohortMetrics.totalStudents}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200">Active Now</p>
                <p className="text-2xl font-black">{cohortMetrics.activeLearners}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200">Avg Focus</p>
                <p className="text-2xl font-black">{cohortMetrics.averageFocusScore}%</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200">AI Dependency</p>
                <p className="text-2xl font-black">{cohortMetrics.aiDependencyLevel}%</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-8">
          {selectedStudent ? (
            <>
              {/* Student Profile Overview */}
              <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white text-3xl font-black shadow-lg shadow-indigo-100">
                      {selectedStudent.name.charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-slate-900">{selectedStudent.name}</h2>
                      <p className="text-slate-500 font-medium">{selectedStudent.email}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Cognitive State Summary */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {[
                  { label: 'Focus Level', value: studentMetrics.length > 0 ? Math.round(studentMetrics[studentMetrics.length-1].focus_score) : 0, icon: Activity, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                  { label: 'Burnout Risk', value: studentMetrics.length > 0 ? Math.round(studentMetrics[studentMetrics.length-1].burnout_probability) : 0, icon: Zap, color: 'text-orange-600', bg: 'bg-orange-50' },
                  { label: 'Fatigue Index', value: studentMetrics.length > 0 ? Math.round(studentMetrics[studentMetrics.length-1].fatigue_index) : 0, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
                  { label: 'Integrity Risk', value: studentReports.length > 0 ? (studentReports[0].dependency_level === 'High' ? 85 : studentReports[0].dependency_level === 'Medium' ? 45 : 15) : 0, icon: ShieldAlert, color: 'text-purple-600', bg: 'bg-purple-50' }
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <div className={`p-3 ${stat.bg} ${stat.color} rounded-2xl`}>
                        <stat.icon className="w-6 h-6" />
                      </div>
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">{stat.label}</p>
                    <p className="text-2xl font-black text-slate-900">{stat.value}%</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 text-center">
              <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Select a student to view analysis</p>
            </div>
          )}
        </div>
      </div>

      {/* Alerts Section */}
      <div className="space-y-6">
        <h3 className="text-2xl font-bold">Active Alerts</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h4 className="font-bold mb-4 flex items-center gap-2"><ShieldAlert className="w-5 h-5 text-purple-500" /> AI Dependency</h4>
            <div className="space-y-4">
              {allAlerts.filter(a => a.type === 'ai_dependency').map((alert, i) => (
                <div key={i} className="p-4 bg-purple-50 rounded-2xl border border-purple-100">
                  <p className="text-sm font-bold text-purple-900">{alert.userName}</p>
                  <p className="text-xs text-purple-700 mt-1">{alert.message}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h4 className="font-bold mb-4 flex items-center gap-2"><TrendingDown className="w-5 h-5 text-orange-500" /> Weak Skills</h4>
            <div className="space-y-4">
              {allAlerts.filter(a => a.type === 'weak_skill').map((alert, i) => (
                <div key={i} className="p-4 bg-orange-50 rounded-2xl border border-orange-100">
                  <p className="text-sm font-bold text-orange-900">{alert.userName}</p>
                  <p className="text-xs text-orange-700 mt-1">{alert.message}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h4 className="font-bold mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-red-500" /> Stress Alerts</h4>
            <div className="space-y-4">
              {allAlerts.filter(a => a.type === 'cognitive_stress').map((alert, i) => (
                <div key={i} className="p-4 bg-red-50 rounded-2xl border border-red-100">
                  <p className="text-sm font-bold text-red-900">{alert.userName}</p>
                  <p className="text-xs text-red-700 mt-1">{alert.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recordings Section */}
      <div className="space-y-6">
        <h3 className="text-2xl font-bold">Student Recorded Videos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {allSessions.map((session, i) => (
            <div key={i} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all">
              <div className="aspect-video bg-slate-900 relative">
                {session.video_url ? (
                  <video 
                    src={session.video_url} 
                    controls 
                    className="w-full h-full object-cover"
                    poster="https://picsum.photos/seed/video/400/225"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600">
                    <Video className="w-12 h-12 opacity-20" />
                    <p className="absolute bottom-4 text-[10px] font-bold uppercase tracking-widest">No Video Available</p>
                  </div>
                )}
              </div>
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h4 className="font-bold text-slate-900">{session.userName}</h4>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{new Date(session.timestamp).toLocaleString()}</p>
                  </div>
                  <div className="px-3 py-1 bg-slate-100 rounded-full text-[10px] font-black text-slate-600">
                    {Math.floor(session.duration_seconds / 60)}m {session.duration_seconds % 60}s
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="flex-1 p-3 bg-slate-50 rounded-xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Focus</p>
                    <p className="text-lg font-black text-indigo-600">{Math.round(session.focus_score)}%</p>
                  </div>
                  <div className="flex-1 p-3 bg-slate-50 rounded-xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Fatigue</p>
                    <p className="text-lg font-black text-orange-600">{Math.round(session.fatigue_index || 0)}%</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {allSessions.length === 0 && (
            <div className="col-span-full py-20 text-center bg-white rounded-3xl border border-dashed border-slate-200">
              <Video className="w-12 h-12 text-slate-200 mx-auto mb-4" />
              <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">No recorded videos yet</p>
            </div>
          )}
        </div>
      </div>

      {/* System Console Section */}
      <div className="space-y-6">
        <h3 className="text-2xl font-bold">System Console</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold">CPU Usage</h3>
              <Activity className="w-5 h-5 text-indigo-500" />
            </div>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-black text-slate-900">{metrics.cpu}%</span>
            </div>
            <div className="mt-4 h-2 bg-slate-100 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${metrics.cpu}%` }}
                className={`h-full ${metrics.cpu > 80 ? 'bg-red-500' : 'bg-indigo-500'}`}
              />
            </div>
          </div>
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold">Memory</h3>
              <Zap className="w-5 h-5 text-emerald-500" />
            </div>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-black text-slate-900">{metrics.memory}%</span>
            </div>
            <div className="mt-4 h-2 bg-slate-100 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${metrics.memory}%` }}
                className="h-full bg-emerald-500"
              />
            </div>
          </div>
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold">Security Audit</h3>
              <ShieldAlert className="w-5 h-5 text-red-500" />
            </div>
            <p className="text-sm font-bold text-slate-900">{securityAudit.activeSessions} Active Sessions</p>
            <p className="text-xs text-slate-500 mt-1">{securityAudit.unusualActivity.length} Unusual Activities</p>
          </div>
        </div>
      </div>

      {/* Content Management Section */}
      <div className="space-y-6">
        <h3 className="text-2xl font-bold">Content Management</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h4 className="font-bold mb-6 flex items-center gap-2"><FileText className="w-5 h-5 text-indigo-500" /> Publish Notes</h4>
            <form onSubmit={handleUploadNote} className="space-y-4">
              <input 
                type="text"
                value={newNote.title}
                onChange={(e) => setNewNote({ ...newNote, title: e.target.value })}
                className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl text-sm"
                placeholder="Note Title"
              />
              <textarea 
                value={newNote.content}
                onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                rows={4}
                className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl text-sm resize-none"
                placeholder="Content (Markdown)"
              />
              <button 
                disabled={isUploading}
                className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isUploading ? <Activity className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Publish Note
              </button>
            </form>
          </div>
          <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h4 className="font-bold mb-6 flex items-center gap-2"><PlusCircle className="w-5 h-5 text-emerald-500" /> Content Library</h4>
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {notes.map((note) => (
                <div key={note.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{note.title}</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">{new Date(note.timestamp).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => handleDeleteNote(note.id)} className="p-2 text-slate-300 hover:text-red-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
