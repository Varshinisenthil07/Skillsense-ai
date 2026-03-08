import React from 'react';
import { motion } from 'motion/react';
import { Network, Database, Cpu, Layout, BarChart3, ShieldCheck, Activity, Zap } from 'lucide-react';

export const ResearchArchitecture: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-12 pb-20">
      <header className="text-center space-y-4">
        <div className="inline-block px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold uppercase tracking-widest">
          IEEE Research Documentation
        </div>
        <h1 className="text-4xl font-black tracking-tight text-slate-900">
          SkillSense AI: A Multi-Modal Cognitive-Aware Adaptive Learning Framework
        </h1>
        <p className="text-lg text-slate-500 max-w-2xl mx-auto">
          System Architecture, Data Flow, and Evaluation Metrics for Real-Time Burnout Prediction and Adaptive Pedagogy.
        </p>
      </header>

      {/* System Diagram Section */}
      <section className="space-y-8">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <Network className="w-6 h-6 text-indigo-600" />
          <h2 className="text-2xl font-bold">System Architecture Diagram</h2>
        </div>
        
        <div className="bg-slate-50 p-10 rounded-3xl border border-slate-200 relative overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative z-10">
            <ArchitectureNode 
              icon={Activity} 
              title="Data Acquisition" 
              items={['Mouse Dynamics', 'Keystroke Latency', 'Inactivity Gaps', 'Camera Feed']}
              color="bg-blue-500"
            />
            <ArchitectureNode 
              icon={Cpu} 
              title="Cognitive Engine" 
              items={['Fatigue Indexing', 'Stress Probability', 'Focus Scoring', 'Burnout Prediction']}
              color="bg-purple-500"
            />
            <ArchitectureNode 
              icon={Database} 
              title="Knowledge Graph" 
              items={['Skill Mapping', 'Career Readiness', 'Historical Trends', 'User Profiles']}
              color="bg-indigo-500"
            />
            <ArchitectureNode 
              icon={Layout} 
              title="Adaptive UI" 
              items={['UI Mode Switching', 'Difficulty Scaling', 'AI Mentorship', 'Calm Interventions']}
              color="bg-emerald-500"
            />
          </div>
          
          {/* Connecting Lines (Simplified) */}
          <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-slate-200 -translate-y-1/2 z-0" />
        </div>

        <div className="prose prose-slate max-w-none">
          <p>
            The <strong>SkillSense AI</strong> architecture follows a modular <em>Sense-Analyze-Adapt</em> loop. 
            The system captures high-fidelity behavioral data (Data Acquisition Layer) which is processed by the 
            <strong>Cognitive Engine</strong> using proprietary heuristic models to derive psychological states. 
            These states inform the <strong>Adaptive UI Layer</strong>, which modifies the learning environment 
            in real-time to maintain the student in the <em>Zone of Proximal Development (ZPD)</em>.
          </p>
        </div>
      </section>

      {/* Evaluation Metrics Section */}
      <section className="space-y-8">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <BarChart3 className="w-6 h-6 text-indigo-600" />
          <h2 className="text-2xl font-bold">Evaluation Metrics & KPIs</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <MetricCard 
            title="Cognitive Load Index (CLI)"
            formula="CLI = (α * Fatigue + β * Stress) / (γ * Focus)"
            description="Measures the mental effort required. High CLI triggers UI simplification and difficulty reduction."
          />
          <MetricCard 
            title="Skill Acquisition Rate (SAR)"
            formula="SAR = ΔCompetency / ΔTime"
            description="Quantifies the speed of learning. Used to validate the effectiveness of adaptive interventions."
          />
          <MetricCard 
            title="Burnout Resilience Score (BRS)"
            formula="BRS = 1 - P(Burnout)"
            description="Predictive metric indicating the student's capacity to continue high-intensity learning."
          />
          <MetricCard 
            title="Engagement Consistency (EC)"
            formula="EC = 1 - (σ_Activity / μ_Activity)"
            description="Measures the stability of student focus over time, derived from mouse and keyboard dynamics."
          />
        </div>
      </section>

      {/* Research Methodology */}
      <section className="bg-indigo-900 text-white p-10 rounded-3xl space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-indigo-300" />
          <h2 className="text-2xl font-bold">Methodological Rigor</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-indigo-100">
          <div>
            <h4 className="font-bold text-white mb-2">Privacy-Preserving</h4>
            <p className="text-sm">Local processing of behavioral data ensures student privacy while maintaining high-fidelity tracking.</p>
          </div>
          <div>
            <h4 className="font-bold text-white mb-2">Real-Time Adaptation</h4>
            <p className="text-sm">Latency-sensitive feedback loop (&lt; 100ms) for UI transitions ensures seamless learning experiences.</p>
          </div>
          <div>
            <h4 className="font-bold text-white mb-2">AI-Augmented</h4>
            <p className="text-sm">Integration with Large Language Models (LLMs) provides qualitative depth to quantitative metrics.</p>
          </div>
        </div>
      </section>
    </div>
  );
};

const ArchitectureNode = ({ icon: Icon, title, items, color }: any) => (
  <motion.div 
    whileHover={{ y: -5 }}
    className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 relative z-10"
  >
    <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center text-white shadow-lg`}>
      <Icon className="w-6 h-6" />
    </div>
    <h3 className="font-bold text-slate-900">{title}</h3>
    <ul className="space-y-1">
      {items.map((item: string) => (
        <li key={item} className="text-xs text-slate-500 flex items-center gap-2">
          <div className="w-1 h-1 bg-slate-300 rounded-full" />
          {item}
        </li>
      ))}
    </ul>
  </motion.div>
);

const MetricCard = ({ title, formula, description }: any) => (
  <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
    <h3 className="font-bold text-slate-900">{title}</h3>
    <code className="block p-3 bg-slate-50 rounded-lg text-indigo-600 font-mono text-sm">
      {formula}
    </code>
    <p className="text-sm text-slate-500 leading-relaxed">
      {description}
    </p>
  </div>
);
