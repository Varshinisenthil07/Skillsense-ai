export type UIMode = 'normal' | 'focus' | 'calm';

export interface User {
  id: string;
  email: string;
  name: string;
  role?: 'student' | 'admin' | 'mentor';
}

export interface Course {
  id: number;
  title: string;
  description: string;
  category: string;
  duration_minutes: number;
}

export interface Module {
  id: number;
  course_id: number;
  title: string;
  content: string;
  type: 'video' | 'notes' | 'quiz';
  duration_minutes: number;
  video_url?: string;
  notes?: string;
}

export interface CognitiveMetric {
  id: number;
  user_id: string;
  userId?: string;
  focus_score: number;
  focusScore?: number;
  fatigue_index: number;
  fatigueIndex?: number;
  stress_probability: number;
  stressProbability?: number;
  burnout_probability: number;
  burnoutProbability?: number;
  ai_probability?: number;
  aiProbability?: number;
  timestamp: string;
}

export interface QuizAttempt {
  title: string;
  score: number;
  total_questions: number;
  totalQuestions?: number;
  category: string;
}

export interface UserProgress {
  id: number;
  user_id: number;
  module_id: number;
  course_id: number;
  status: 'completed' | 'in_progress';
  last_accessed: string;
}

export interface Certificate {
  certificateId: string;
  userId: string;
  courseId: number;
  courseTitle: string;
  completionDate: string;
}

export interface IntegrityAnalysis {
  id?: string;
  userId: string;
  quizId: string;
  questionId: string;
  questionText?: string;
  answerText: string;
  typingSpeed: number; // characters per minute
  typingPauses: number; // count of pauses > 2s
  pasteDetected: boolean;
  suddenInsertion: boolean;
  responseTime: number; // seconds
  aiProbabilityScore: number;
  classification: 'Student Written' | 'Possibly AI Assisted' | 'Highly Likely AI Generated';
  analysisReason: string;
  conceptSummary?: string;
  conceptTopic?: string;
  timestamp: string;
}

export interface IntegrityReport {
  id?: string;
  user_id: string;
  userId?: string;
  quiz_id: string;
  quizId?: string;
  quiz_attempt_id?: number;
  quizAttemptId?: number;
  total_questions: number;
  totalQuestions?: number;
  student_written_count: number;
  studentWrittenCount?: number;
  ai_assisted_count: number;
  aiAssistedCount?: number;
  highly_ai_generated_count: number;
  highlyAiGeneratedCount?: number;
  average_ai_probability: number;
  averageAiProbability?: number;
  ai_dependency_score?: number;
  aiDependencyScore?: number;
  dependency_level: 'Independent Learner' | 'Moderate AI Use' | 'High AI Dependency' | 'Very High AI Reliance' | 'High' | 'Medium' | 'Low';
  dependencyLevel?: string;
  flagged_questions: string;
  flaggedQuestions?: any;
  weak_concepts?: string[];
  weakConcepts?: string[];
  recommendations?: string[];
  feedback?: string;
  timestamp: string;
}

export interface JobRole {
  role: string;
  skills: string[];
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: 'todo' | 'in-progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  createdAt: any;
}

export interface StudyPlan {
  id: string;
  userId: string;
  subject: string;
  goal: string;
  days: {
    day: number;
    tasks: string[];
    topics: string[];
  }[];
  createdAt: any;
}

export const JOB_ROLES: JobRole[] = [
  { role: 'Data Analyst', skills: ['Python', 'SQL', 'Statistics', 'Power BI'] },
  { role: 'AI Engineer', skills: ['Python', 'ML', 'Deep Learning', 'TensorFlow'] },
  { role: 'Embedded Engineer', skills: ['C', 'Microcontrollers', 'IoT', 'PCB'] },
  { role: 'Cloud Architect', skills: ['AWS', 'Azure', 'Serverless', 'Infrastructure'] },
  { role: 'Security Engineer', skills: ['Cybersecurity', 'Network Security', 'OWASP', 'SQL Injection'] },
  { role: 'Full Stack Developer', skills: ['Microservices', 'Docker', 'MERN', 'Full Stack'] }
];
