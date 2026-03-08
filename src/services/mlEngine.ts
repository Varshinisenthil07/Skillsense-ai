export const calculateCognitiveMetrics = (data: {
  accuracy: number;
  avg_response_time: number;
  session_duration: number;
  error_rate: number;
}) => {
  const { accuracy, avg_response_time, session_duration, error_rate } = data;

  // Focus Score (0-100)
  const focus_score = Math.min(100, (accuracy * 100) / (avg_response_time + 0.1));

  // Fatigue Index (0-100)
  const fatigue_index = Math.min(100, (session_duration / (accuracy + 0.1)) * 10);

  // Stress Probability (0-100)
  const stress_probability = Math.min(100, (error_rate * 50) + (avg_response_time * 10));

  return {
    focus_score,
    fatigue_index,
    stress_probability,
  };
};

export const predictBurnout = (metrics: {
  fatigue_index: number;
  stress_probability: number;
  error_rate: number;
  response_delay: number;
}) => {
  const { fatigue_index, stress_probability, error_rate, response_delay } = metrics;

  const prob = (0.3 * fatigue_index) + (0.2 * response_delay * 10) + (0.2 * error_rate * 100) + (0.3 * stress_probability);

  return Math.min(100, prob);
};
