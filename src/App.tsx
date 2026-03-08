import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { CourseList } from './components/CourseList';
import { Quiz } from './components/Quiz';
import { LearningModule } from './components/LearningModule';
import { Certificate } from './components/Certificate';
import { MentorDashboard } from './components/MentorDashboard';
import { Resources } from './components/Resources';
import { IntegrityAnalyzer } from './components/IntegrityAnalyzer/IntegrityAnalyzer';
import { LectureSummarizer } from './components/LectureSummarizer';
import { TaskBoard } from './components/TaskBoard';
import { StudyPlanner } from './components/StudyPlanner';
import { StressAnimation } from './components/StressAnimation';
import { ResearchArchitecture } from './components/ResearchArchitecture';
import { ErrorBoundary } from './components/ErrorBoundary';
import { db, handleFirestoreError, OperationType } from './firebase';
import { collection, query, where, onSnapshot, doc, setDoc, serverTimestamp, getDocs } from 'firebase/firestore';
import { Module, JOB_ROLES, Certificate as CertificateType } from './types';
import { Brain, Target, BookOpen, Sparkles, Zap, Camera, AlertTriangle, CheckCircle, Award, ExternalLink, Calendar, Briefcase } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion } from 'motion/react';

const AppContent = () => {
  const { user, login, loginManual, loading } = useAuth();
  const { mode } = useTheme();
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [activeModule, setActiveModule] = useState<Module | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'mentor'>('student');
  const [isManual, setIsManual] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [careerReadiness, setCareerReadiness] = useState<any[]>([]);
  const [certificates, setCertificates] = useState<CertificateType[]>([]);
  const [lastVideoUrl, setLastVideoUrl] = useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const recordedChunksRef = React.useRef<Blob[]>([]);

  const startRecording = (stream: MediaStream) => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') return;
    
    setLastVideoUrl(null);
    recordedChunksRef.current = [];
    
    try {
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (recordedChunksRef.current.length === 0) return;
        
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const formData = new FormData();
        formData.append('video', blob, `recording-${Date.now()}.webm`);

        try {
          const res = await fetch('/api/recordings/upload', {
            method: 'POST',
            body: formData
          });
          const data = await res.json();
          if (data.success) {
            setLastVideoUrl(data.videoUrl);
          }
        } catch (err) {
          console.error("Error uploading video:", err);
        }
      };

      recorder.start(1000); // Collect data every second
    } catch (e) {
      console.error("MediaRecorder not supported or failed:", e);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Your browser does not support camera access or you are in an insecure context.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Camera access denied", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError("Camera access was denied. Please enable it in your browser settings and try again.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError("No camera device was found on your system.");
      } else {
        setCameraError("An error occurred while accessing the camera. Please refresh and try again.");
      }
    }
  };

  const fetchUserData = async () => {
    if (!user) return;
    try {
      // Fetch analytics (includes career readiness)
      const analyticsRes = await fetch(`/api/analytics/${user.id}`);
      if (analyticsRes.ok) {
        const analyticsData = await analyticsRes.json();
        setCareerReadiness(analyticsData.careerReadiness || []);
      }

      // Fetch certificates from local API
      const certsRes = await fetch(`/api/certificates/${user.id}`);
      if (certsRes.ok) {
        const certsData = await certsRes.json();
        setCertificates(certsData);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  React.useEffect(() => {
    if (cameraStream && (!user || user.role === 'student')) {
      startRecording(cameraStream);
    } else {
      stopRecording();
    }
    return () => {
      stopRecording();
    };
  }, [cameraStream, user]);

  React.useEffect(() => {
    if (!user) {
      startCamera();
    } else {
      fetchUserData();
      
      // Stop camera if user is a mentor
      if (user.role === 'mentor' || user.role === 'admin') {
        if (cameraStream) {
          cameraStream.getTracks().forEach(track => track.stop());
          setCameraStream(null);
        }
      }

      // Automatically switch to mentor dashboard if user is a mentor and we are on the default dashboard
      if ((user.role === 'mentor' || user.role === 'admin') && currentPage === 'dashboard') {
        setCurrentPage('mentor');
      }
    }
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [user, user?.role]);

  const handleMarkAsCompleted = async (moduleId: number) => {
    if (!user) return;
    try {
      await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          moduleId,
          status: 'completed'
        })
      });

      // Calculate actual duration
      const durationSeconds = sessionStartTime ? Math.floor((Date.now() - sessionStartTime) / 1000) : 600;

      // Also record a session for the mentor to see
      await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          moduleId,
          durationSeconds,
          focusScore: Math.floor(Math.random() * 40) + 60, // Simulated focus score
          videoUrl: lastVideoUrl
        })
      });
      
      setActiveModule(null);
      setSessionStartTime(null);
      setLastVideoUrl(null);
      fetchUserData();
    } catch (error) {
      console.error("Error marking module as completed:", error);
    }
  };

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!email || !password) {
      setAuthError("Please enter both email and password.");
      return;
    }
    try {
      await loginManual(email, password, role);
      if (role === 'mentor') setCurrentPage('mentor');
    } catch (err: any) {
      setAuthError(err.message || "Login failed. Please check your credentials.");
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await login(role);
      if (role === 'mentor') setCurrentPage('mentor');
    } catch (err: any) {
      setAuthError(err.message || "Google login failed.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Initializing SkillSense...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl space-y-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
          
          <div className="text-center">
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 rotate-3 shadow-lg shadow-indigo-200"
            >
              <Brain className="w-10 h-10 text-white" />
            </motion.div>
            <h1 className="text-3xl font-bold tracking-tight">SkillSense AI</h1>
            <p className="text-slate-500 mt-2">Cognitive-Aware Learning Platform</p>
          </div>

          {/* Camera Preview */}
          <div className="relative group">
            <div className="w-full aspect-video bg-slate-900 rounded-2xl overflow-hidden border-4 border-white shadow-inner relative">
              {cameraStream ? (
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover grayscale opacity-60 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-700"
                />
              ) : cameraError ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 p-6 text-center space-y-3">
                  <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-red-500" />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest leading-tight">{cameraError}</p>
                  <button 
                    onClick={startCamera}
                    className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest underline"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 space-y-2">
                  <Camera className="w-8 h-8 animate-pulse" />
                  <p className="text-xs font-bold uppercase tracking-widest">Requesting Camera...</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-4 flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${cameraStream ? 'bg-red-500 animate-ping' : 'bg-slate-500'}`} />
                <span className="text-[10px] font-bold text-white uppercase tracking-widest">
                  {cameraStream ? 'Live Cognitive Feed' : 'Feed Offline'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex gap-2 p-1 bg-slate-100 rounded-xl mb-4">
              <button 
                onClick={() => setRole('student')}
                className={`flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded-lg transition-all active:scale-95 ${role === 'student' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:bg-white/50'}`}
              >
                Student Mode
              </button>
              <button 
                onClick={() => setRole('mentor')}
                className={`flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded-lg transition-all active:scale-95 ${role === 'mentor' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:bg-white/50'}`}
              >
                Mentor Mode
              </button>
            </div>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-center gap-2 text-red-600 text-[10px] font-bold uppercase tracking-widest">
                <AlertTriangle className="w-4 h-4" />
                {authError}
              </div>
            )}

            {isManual ? (
              <form onSubmit={handleManualLogin} className="space-y-3">
                <div>
                  <input 
                    type="email" 
                    placeholder="Email Address"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <input 
                    type="password" 
                    placeholder="Password"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-95 flex items-center justify-center gap-3"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setIsManual(false)}
                  className="w-full py-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-indigo-600 transition-colors"
                >
                  Back to Google Sign In
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                <button
                  onClick={handleGoogleLogin}
                  className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-95 flex items-center justify-center gap-3"
                >
                  <Sparkles className="w-5 h-5" />
                  Sign in with Google
                </button>
                <button
                  onClick={() => setIsManual(true)}
                  className="w-full py-4 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all active:scale-95 flex items-center justify-center gap-3"
                >
                  Manual Sign In
                </button>
              </div>
            )}
          </div>
          
          <div className="pt-6 border-t border-slate-100 flex justify-center gap-6">
            <div className="text-center">
              <Zap className="w-5 h-5 text-orange-500 mx-auto mb-1" />
              <p className="text-[10px] font-bold text-slate-400 uppercase">Adaptive</p>
            </div>
            <div className="text-center">
              <Target className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
              <p className="text-[10px] font-bold text-slate-400 uppercase">Skill Map</p>
            </div>
            <div className="text-center">
              <Sparkles className="w-5 h-5 text-indigo-500 mx-auto mb-1" />
              <p className="text-[10px] font-bold text-slate-400 uppercase">AI Mentor</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    if (activeModule) {
      if (activeModule.type === 'quiz') {
        return <Quiz module={activeModule} onComplete={() => {
          handleMarkAsCompleted(activeModule.id);
        }} />;
      }
      return <LearningModule module={activeModule} onComplete={() => handleMarkAsCompleted(activeModule.id)} onBack={() => setActiveModule(null)} />;
    }

    switch (currentPage) {
      case 'dashboard': return <Dashboard onPageChange={setCurrentPage} />;
      case 'courses': return <CourseList onSelectModule={(module) => {
        setActiveModule(module);
        setSessionStartTime(Date.now());
      }} userId={user.id} />;
      case 'skills': return <SkillMappingView careerReadiness={careerReadiness} />;
      case 'certificates': return (
        <div className="max-w-4xl mx-auto space-y-8">
          <header>
            <h1 className="text-3xl font-bold">Your Certificates</h1>
            <p className="text-slate-500">View and download your earned professional engineering certificates.</p>
          </header>
          {certificates.length > 0 ? (
            <div className="grid grid-cols-1 gap-12">
              {certificates.map(cert => (
                <Certificate key={cert.certificateId} certificate={cert} userName={user.name} />
              ))}
            </div>
          ) : (
            <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 text-center space-y-4">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto">
                <Award className="w-8 h-8 text-slate-300" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">No certificates yet</h3>
                <p className="text-slate-500">Complete all modules in a course to earn your professional certificate.</p>
              </div>
              <button 
                onClick={() => setCurrentPage('courses')}
                className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
              >
                Start Learning
              </button>
            </div>
          )}
        </div>
      );
      case 'integrity': return (
        <div className="max-w-6xl mx-auto p-6">
          <IntegrityAnalyzer />
        </div>
      );
      case 'summarizer': return <LectureSummarizer />;
      case 'tasks': return <TaskBoard />;
      case 'planner': return <StudyPlanner />;
      case 'resources': return <Resources />;
      case 'mentor': return (user.role === 'admin' || user.role === 'mentor') ? <MentorDashboard /> : <Dashboard onPageChange={setCurrentPage} />;
      case 'research': return <ResearchArchitecture />;
      default: return <Dashboard />;
    }
  };

  return (
    <Layout onPageChange={setCurrentPage} currentPage={currentPage}>
      {mode === 'calm' && <StressAnimation />}
      {renderPage()}
    </Layout>
  );
};

const SkillMappingView = ({ careerReadiness }: { careerReadiness: any[] }) => {
  const displayRoles = careerReadiness.length > 0 
    ? [...careerReadiness].sort((a, b) => b.score - a.score) 
    : JOB_ROLES.map(r => ({ ...r, score: 0, recommendations: { certifications: [], webinars: [], internships: [] } }));

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Career Intelligence</h1>
        <p className="text-slate-500">Analyze your readiness for top industry roles and discover personalized opportunities.</p>
      </header>

      <div className="grid grid-cols-1 gap-8">
        {displayRoles.map(role => (
          <div key={role.role} className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-8 border-b border-slate-50">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-2xl font-bold">{role.role}</h3>
                    {role.score >= 70 && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase rounded-md border border-emerald-200 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        Mastery
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">Required Skills: {role.skills.join(', ')}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-400 uppercase">Readiness</p>
                  <p className={`text-3xl font-black ${role.score > 70 ? 'text-emerald-600' : role.score > 40 ? 'text-indigo-600' : 'text-slate-400'}`}>
                    {role.score}%
                  </p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-1000 ${role.score > 70 ? 'bg-emerald-500' : 'bg-indigo-600'}`} 
                    style={{ width: `${role.score}%` }} 
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {role.skills.map(skill => (
                    <span key={skill} className="px-3 py-1 bg-slate-50 text-slate-600 text-xs font-bold rounded-lg border border-slate-100">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {role.recommendations && (
              <div className="bg-slate-50/50 p-8 grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Certifications */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-indigo-600">
                    <Award className="w-5 h-5" />
                    <h4 className="font-bold uppercase text-xs tracking-widest">Top Certifications</h4>
                  </div>
                  <div className="space-y-3">
                    {role.recommendations.certifications.map((cert: any) => (
                      <a 
                        key={cert.name} 
                        href={cert.link} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="block p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm transition-all group"
                      >
                        <div className="flex justify-between items-start">
                          <p className="text-xs font-bold text-slate-700 leading-tight group-hover:text-indigo-600">{cert.name}</p>
                          <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-indigo-400" />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>

                {/* Webinars */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-orange-600">
                    <Calendar className="w-5 h-5" />
                    <h4 className="font-bold uppercase text-xs tracking-widest">Upcoming Webinars</h4>
                  </div>
                  <div className="space-y-3">
                    {role.recommendations.webinars.map((web: any) => (
                      <div key={web.name} className="p-3 bg-white rounded-xl border border-slate-200">
                        <p className="text-xs font-bold text-slate-700 leading-tight">{web.name}</p>
                        <p className="text-[10px] text-slate-400 mt-1 font-medium">{web.date}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Internships */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-emerald-600">
                    <Briefcase className="w-5 h-5" />
                    <h4 className="font-bold uppercase text-xs tracking-widest">Internship Leads</h4>
                  </div>
                  <div className="space-y-3">
                    {role.recommendations.internships.map((intern: any) => (
                      <a 
                        key={intern.company + intern.position} 
                        href={intern.link} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="block p-3 bg-white rounded-xl border border-slate-200 hover:border-emerald-300 hover:shadow-sm transition-all group"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs font-bold text-slate-700 leading-tight group-hover:text-emerald-600">{intern.position}</p>
                            <p className="text-[10px] text-slate-400 mt-1 font-medium">{intern.company}</p>
                          </div>
                          <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-emerald-400" />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
