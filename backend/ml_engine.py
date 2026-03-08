import math

def calculate_cognitive_metrics(data):
    """
    Calculates Focus Score, Fatigue Index, and Stress Probability.
    
    Metrics used:
    - avg_response_time
    - quiz_accuracy
    - session_duration
    - error_rate
    - mouse_inactivity
    - keyboard_inactivity
    """
    accuracy = data.get('accuracy', 0)
    avg_response_time = data.get('avg_response_time', 1)
    session_duration = data.get('session_duration', 1)
    error_rate = data.get('error_rate', 0)
    
    # Focus Score (0-100)
    # focus_score = accuracy * (1 / avg_response_time)
    # Normalized to 100
    focus_score = min(100, (accuracy * 100) / (avg_response_time + 0.1))
    
    # Fatigue Index (0-100)
    # fatigue_index = session_time / accuracy
    fatigue_index = min(100, (session_duration / (accuracy + 0.1)) * 10)
    
    # Stress Probability (0-100)
    # Based on error rate and response time volatility (simplified)
    stress_probability = min(100, (error_rate * 50) + (avg_response_time * 10))
    
    return {
        "focus_score": focus_score,
        "fatigue_index": fatigue_index,
        "stress_probability": stress_probability
    }

def predict_burnout(metrics):
    """
    Calculates burnout probability:
    burnout_probability = 0.3 * fatigue_index + 0.2 * response_delay + 0.2 * error_rate + 0.3 * stress_probability
    """
    fatigue = metrics.get('fatigue_index', 0)
    stress = metrics.get('stress_probability', 0)
    error_rate = metrics.get('error_rate', 0)
    response_delay = metrics.get('response_delay', 0)
    
    prob = (0.3 * fatigue) + (0.2 * response_delay * 10) + (0.2 * error_rate * 100) + (0.3 * stress)
    
    return min(100, prob)

def get_career_readiness(student_skills, role_requirements):
    """
    Calculate career readiness % = (Skills above threshold / Total required skills) * 100
    """
    if not role_requirements:
        return 0
        
    ready_count = 0
    for skill in role_requirements:
        if student_skills.get(skill, 0) >= 70:
            ready_count += 1
            
    return (ready_count / len(role_requirements)) * 100

def calculate_ai_probability(data):
    """
    Calculates AI Probability Score (0-100)
    Formula: 0.30 * paste_detected + 0.20 * typing_speed_anomaly + 0.20 * response_time_anomaly + 0.15 * vocabulary_complexity + 0.15 * answer_length_vs_time
    """
    paste_detected = 100 if data.get('paste_detected', False) or data.get('sudden_insertion', False) else 0
    
    # Typing speed anomaly: suspicious if > 400 CPM
    typing_speed = data.get('typing_speed', 0)
    typing_speed_anomaly = min(100, (typing_speed / 400) * 100) if typing_speed > 300 else 0
    
    # Response time anomaly: suspicious if < 5s for long answers
    response_time = data.get('response_time', 10)
    answer_length = len(data.get('answer_text', ""))
    response_time_anomaly = 0
    if answer_length > 100 and response_time < 5:
        response_time_anomaly = 100
    elif answer_length > 50 and response_time < 3:
        response_time_anomaly = 100
        
    # Vocabulary complexity (heuristic: avg word length)
    words = data.get('answer_text', "").split()
    avg_word_length = sum(len(word) for word in words) / len(words) if words else 0
    vocabulary_complexity = min(100, (avg_word_length / 8) * 100) if avg_word_length > 6 else 0
    
    # Answer length vs time
    length_vs_time = (answer_length / (response_time + 0.1))
    length_vs_time_anomaly = min(100, (length_vs_time / 20) * 100) if length_vs_time > 10 else 0
    
    prob = (0.30 * paste_detected) + \
           (0.20 * typing_speed_anomaly) + \
           (0.20 * response_time_anomaly) + \
           (0.15 * vocabulary_complexity) + \
           (0.15 * length_vs_time_anomaly)
           
    return min(100, prob)

def get_ai_dependency_level(score):
    if score <= 25: return "Independent Learner"
    if score <= 50: return "Moderate AI Use"
    if score <= 75: return "High AI Dependency"
    return "Very High AI Reliance"
