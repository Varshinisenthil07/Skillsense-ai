import { generateContent, chat, generateJSON } from "./openRouter";
import { QuizAttempt, CognitiveMetric } from "../types";

export async function getMentorSuggestions(quizStats: QuizAttempt[], latestMetrics?: CognitiveMetric) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return "API Key not configured. Please add OPENROUTER_API_KEY to your .env.local file.";

  const weakSkills = quizStats
    .filter(q => (q.score / q.total_questions) < 0.5)
    .map(q => q.category);

  const cognitiveContext = latestMetrics ? `
    Current Cognitive State:
    - Focus Score: ${latestMetrics.focusScore}%
    - Fatigue Index: ${latestMetrics.fatigueIndex}%
    - Stress Probability: ${latestMetrics.stressProbability}%
    - Burnout Risk: ${latestMetrics.burnoutProbability}%
  ` : '';

  const prompt = `
    Student quiz performance: ${JSON.stringify(quizStats)}
    Weak skills detected: ${weakSkills.join(', ')}
    ${cognitiveContext}
    
    Provide personalized suggestions for improvement.
    If stress or fatigue is high, suggest relaxation or shorter bursts of learning.
    If focus is high, suggest deep-dive projects.
    
    You MUST structure your response exactly as follows:
    
    ### AI Mentor Recommendations for [Skill Name]
    
    #### 📋 2 Mini Tasks
    1. [Task 1]
    2. [Task 2]
    
    #### 🏋️ 1 Practice Exercise
    - [Exercise Description]
    
    #### 🚀 1 Project Suggestion
    - [Project Description]
    
    #### 📚 1 Concept Revision
    - [Revision Recommendation]
    
    Keep it concise, supportive, and actionable.
  `;

  try {
    const response = await generateContent(prompt);
    return response;
  } catch (error) {
    console.error("AI Mentor Error:", error);
    return "Unable to generate suggestions at this time.";
  }
}

export async function getStudentAnalysisForMentor(studentName: string, quizStats: any[], latestMetrics?: any, sessionStats?: any[]) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return "API Key not configured.";

  const cognitiveContext = latestMetrics ? `
    Current Cognitive State:
    - Focus Score: ${latestMetrics.focusScore}%
    - Fatigue Index: ${latestMetrics.fatigueIndex}%
    - Stress Probability: ${latestMetrics.stressProbability}%
    - Burnout Risk: ${latestMetrics.burnoutProbability}%
  ` : 'No cognitive data available.';

  const activityContext = sessionStats && sessionStats.length > 0 ? `
    Recent Behavioral Activity (last ${sessionStats.length} sessions):
    - Avg Duration: ${Math.round(sessionStats.reduce((acc, s) => acc + s.duration, 0) / sessionStats.length)}s
    - Avg Mouse Clicks: ${Math.round(sessionStats.reduce((acc, s) => acc + (s.mouseClicks || 0), 0) / sessionStats.length)}
    - Avg Idle Time: ${Math.round(sessionStats.reduce((acc, s) => acc + (s.idleDuration || 0), 0) / sessionStats.length)}s
  ` : 'No behavioral activity data available.';

  const prompt = `
    Analyze the following student's activity for a mentor:
    Student Name: ${studentName}
    Quiz Performance: ${JSON.stringify(quizStats)}
    ${cognitiveContext}
    ${activityContext}
    
    Provide a concise analysis for the mentor including:
    1. Overall progress assessment.
    2. Specific areas where the student is struggling (academic and behavioral).
    3. Well-being assessment based on cognitive metrics and activity patterns (e.g., high idle time might indicate confusion or disengagement).
    4. Actionable advice for the mentor to support this student.
    
    Use a professional and insightful tone.
  `;

  try {
    const response = await generateContent(prompt);
    return response;
  } catch (error) {
    console.error("AI Mentor Error:", error);
    return "Unable to generate analysis at this time.";
  }
}

export async function chatWithAI(message: string, history: any[], quizStats: QuizAttempt[], latestMetrics?: CognitiveMetric) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return "API Key not configured.";

  const cognitiveContext = latestMetrics ? `
    Student Current State:
    - Focus: ${latestMetrics.focusScore}%
    - Fatigue: ${latestMetrics.fatigueIndex}%
    - Stress: ${latestMetrics.stressProbability}%
  ` : '';

  const systemInstruction = `
    You are the SkillSense AI Mentor, a supportive and highly intelligent learning assistant.
    Your goal is to help the student master their skills while maintaining their well-being.
    
    Context:
    - Student Performance: ${JSON.stringify(quizStats)}
    ${cognitiveContext}
    
    Guidelines:
    - Be encouraging but professional.
    - Use the student's cognitive state to tailor your advice (e.g., if they are stressed, suggest a break).
    - Provide actionable learning tips.
    - Keep responses concise and formatted with markdown.
  `;

  try {
    const messages = [
      { role: "system" as const, content: systemInstruction },
      ...history.map((h: any) => ({ role: h.role as "user" | "assistant", content: h.content })),
      { role: "user" as const, content: message }
    ];
    
    const response = await chat(messages);
    return response;
  } catch (error) {
    console.error("Chat Error:", error);
    return "I'm having trouble connecting to my neural network. Please try again in a moment.";
  }
}

