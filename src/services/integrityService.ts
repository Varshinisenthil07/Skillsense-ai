import { generateJSON, generateContent } from "./openRouter";
import { IntegrityAnalysis, IntegrityReport } from "../types";

export const analyzeAnswerIntegrity = async (
  answerText: string,
  questionText: string,
  stats: {
    typingSpeed: number;
    typingPauses: number;
    pasteDetected: boolean;
    suddenInsertion: boolean;
    responseTime: number; // in seconds
    typingTime?: number;
    keystrokes?: number;
  }
): Promise<Partial<IntegrityAnalysis>> => {
  try {
    // 1. Get AI Probability Score from Backend
    const backendResponse = await fetch("/api/integrity/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answerText,
        typingSpeed: stats.typingSpeed,
        pasteDetected: stats.pasteDetected,
        suddenInsertion: stats.suddenInsertion,
        responseTime: stats.responseTime,
        typingTime: stats.typingTime,
        keystrokes: stats.keystrokes
      })
    });

    const backendResult = await backendResponse.json();

    // 2. Use OpenRouter for Concept Analysis
    const prompt = `
      Identify the main concept topic for this question.
      Question: "${questionText}"
      
      Return a JSON object with:
      - conceptTopic: string (e.g., "SQL Joins", "Recursion", "Binary Search")
    `;

    const geminiResult = await generateJSON<{ conceptTopic: string }>(prompt);
    
    // 3. Generate Concept Summary if flagged
    let conceptSummary = "";
    if (backendResult.aiProbabilityScore > 40) {
      conceptSummary = await generateConceptSummary(questionText, geminiResult.conceptTopic || "General Concept");
    }

    return {
      ...backendResult,
      conceptTopic: geminiResult.conceptTopic,
      answerText,
      typingSpeed: stats.typingSpeed,
      typingPauses: stats.typingPauses,
      pasteDetected: stats.pasteDetected,
      suddenInsertion: stats.suddenInsertion,
      responseTime: stats.responseTime,
      conceptSummary,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error analyzing integrity:", error);
    return {
      aiProbabilityScore: stats.pasteDetected ? 70 : 10,
      classification: stats.pasteDetected ? "Possibly AI Assisted" : "Student Written",
      analysisReason: "Analysis failed, using heuristic fallback.",
      answerText,
      typingSpeed: stats.typingSpeed,
      typingPauses: stats.typingPauses,
      pasteDetected: stats.pasteDetected,
      suddenInsertion: stats.suddenInsertion,
      responseTime: stats.responseTime,
      timestamp: new Date().toISOString(),
    };
  }
};

export const generateConceptSummary = async (question: string, topic: string): Promise<string> => {
  try {
    const prompt = `
      The student may have used AI to answer this question about "${topic}".
      Question: "${question}"
      
      Provide a simplified explanation of the concept so the student can actually learn it.
      Format the output as a clear summary with:
      - Simplified Explanation
      - Key Idea
      - Short Example
      
      Keep it concise and student-friendly.
    `;

    const response = await generateContent(prompt);
    return response || "No summary available.";
  } catch (error) {
    console.error("Error generating concept summary:", error);
    return "Could not generate summary at this time.";
  }
};

export const generateIntegrityReport = async (
  analyses: IntegrityAnalysis[],
  totalQuizQuestions: number
): Promise<Partial<IntegrityReport>> => {
  try {
    const totalAnalyzed = analyses.length;
    if (totalAnalyzed === 0) {
      return {
        totalQuestions: totalQuizQuestions,
        studentWrittenCount: 0,
        aiAssistedCount: 0,
        highlyAiGeneratedCount: 0,
        averageAiProbability: 0,
        aiDependencyScore: 0,
        dependencyLevel: 'Independent Learner',
        weakConcepts: [],
        recommendations: [],
        flaggedQuestions: [],
        feedback: "No open-ended questions were analyzed in this quiz.",
        timestamp: new Date().toISOString(),
      };
    }

    const studentWrittenCount = analyses.filter(a => a.classification === 'Student Written').length;
    const aiAssistedCount = analyses.filter(a => a.classification === 'Possibly AI Assisted').length;
    const highlyAiGeneratedCount = analyses.filter(a => a.classification === 'Highly Likely AI Generated').length;
    
    // Average AI Probability across analyzed questions
    const averageAiProbability = analyses.reduce((acc, a) => acc + a.aiProbabilityScore, 0) / totalAnalyzed;
    
    // AI Dependency Score (weighted by total questions)
    const aiDependencyScore = (averageAiProbability * totalAnalyzed) / totalQuizQuestions;
    
    let dependencyLevel: IntegrityReport['dependencyLevel'] = 'Independent Learner';
    if (aiDependencyScore > 70) dependencyLevel = 'Very High AI Reliance';
    else if (aiDependencyScore > 40) dependencyLevel = 'High AI Dependency';
    else if (aiDependencyScore > 15) dependencyLevel = 'Moderate AI Use';

    // Weak Concepts
    const weakConcepts = Array.from(new Set(
      analyses
        .filter(a => a.aiProbabilityScore > 40 && a.conceptTopic)
        .map(a => a.conceptTopic!)
    ));

    const flaggedQuestions = analyses
      .filter(a => a.aiProbabilityScore > 40)
      .map(a => ({
        questionId: a.questionId,
        questionText: a.questionText,
        probability: a.aiProbabilityScore,
        reason: a.analysisReason,
        conceptSummary: a.conceptSummary
      }));

    const prompt = `
      Generate smart practice recommendations and feedback for a student based on their quiz integrity report.
      
      Weak Concepts (frequently copied from AI): ${weakConcepts.join(", ")}
      AI Dependency Score: ${aiDependencyScore.toFixed(1)}% (${dependencyLevel})
      
      The student is using AI for these topics. Provide a "Learning Roadmap" to help them master these concepts so they don't need AI assistance in the future.
      
      Return a JSON object with:
      - recommendations: string[] (specific practice exercises, mini tasks, or revision materials)
      - feedback: string (encouraging summary explaining why learning these topics is better than using AI)
    `;

    const result = await generateJSON<{ recommendations: string[]; feedback: string }>(prompt);

    return {
      totalQuestions: totalQuizQuestions,
      studentWrittenCount,
      aiAssistedCount,
      highlyAiGeneratedCount,
      averageAiProbability,
      aiDependencyScore,
      dependencyLevel,
      weakConcepts,
      recommendations: result.recommendations || [],
      flaggedQuestions,
      feedback: result.feedback || "Keep up the honest work!",
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error generating integrity report:", error);
    return {
      totalQuestions: analyses.length,
      studentWrittenCount: 0,
      aiAssistedCount: 0,
      highlyAiGeneratedCount: 0,
      averageAiProbability: 0,
      aiDependencyScore: 0,
      dependencyLevel: 'Independent Learner',
      weakConcepts: [],
      recommendations: [],
      flaggedQuestions: [],
      feedback: "Analysis completed. Please review your answers.",
      timestamp: new Date().toISOString(),
    };
  }
};

