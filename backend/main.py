import sqlite3
from fastapi import FastAPI, HTTPException, Depends, Body
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import uvicorn
import datetime
import os
from ml_engine import calculate_cognitive_metrics, predict_burnout, get_career_readiness, calculate_ai_probability, get_ai_dependency_level

app = FastAPI(title="SkillSense AI API")

# --- Database Setup ---
DB_PATH = "skillsense.db"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    # Tables are already initialized by server.ts, but we ensure they exist here too
    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password TEXT,
            name TEXT,
            role TEXT DEFAULT 'student'
        );

        CREATE TABLE IF NOT EXISTS courses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            description TEXT,
            category TEXT,
            duration_minutes INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS modules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER,
            title TEXT,
            content TEXT,
            type TEXT,
            duration_minutes INTEGER DEFAULT 0,
            display_order INTEGER DEFAULT 0,
            FOREIGN KEY(course_id) REFERENCES courses(id)
        );

        CREATE TABLE IF NOT EXISTS user_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            module_id INTEGER,
            status TEXT,
            last_accessed DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(module_id) REFERENCES modules(id)
        );

        CREATE TABLE IF NOT EXISTS quiz_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            module_id INTEGER,
            score INTEGER,
            total_questions INTEGER,
            response_time_avg REAL,
            error_rate REAL,
            inactivity_gaps INTEGER,
            mouse_clicks INTEGER DEFAULT 0,
            key_presses INTEGER DEFAULT 0,
            attempt_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(module_id) REFERENCES modules(id)
        );

        CREATE TABLE IF NOT EXISTS cognitive_metrics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            focus_score REAL,
            fatigue_index REAL,
            stress_probability REAL,
            burnout_probability REAL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            content TEXT,
            mentor_id INTEGER,
            mentor_name TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS integrity_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            quiz_id TEXT,
            quiz_attempt_id INTEGER,
            total_questions INTEGER,
            student_written_count INTEGER,
            ai_assisted_count INTEGER,
            highly_ai_generated_count INTEGER,
            average_ai_probability REAL,
            dependency_level TEXT,
            flagged_questions TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS mentor_settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            key TEXT UNIQUE,
            value TEXT
        );

        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            type TEXT,
            message TEXT,
            severity TEXT,
            is_read INTEGER DEFAULT 0,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            module_id INTEGER,
            duration_seconds INTEGER,
            focus_score REAL,
            fatigue_index REAL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(module_id) REFERENCES modules(id)
        );
    """)
    conn.commit()
    conn.close()

init_db()

# --- Schemas ---
class UserLogin(BaseModel):
    email: str
    role: Optional[str] = "student"

class CourseCreate(BaseModel):
    title: str
    description: str
    category: str
    duration_minutes: Optional[int] = 0

class ModuleCreate(BaseModel):
    course_id: int
    title: str
    content: str
    type: str
    duration_minutes: Optional[int] = 0
    display_order: Optional[int] = 0

class NoteCreate(BaseModel):
    title: str
    content: str
    mentorId: int
    mentorName: str

class SessionCreate(BaseModel):
    userId: int
    moduleId: int
    durationSeconds: int
    focusScore: float
    fatigueIndex: Optional[float] = 0

class SettingsUpdate(BaseModel):
    settings: Dict[str, Any]

# --- Routes ---

@app.get("/api/health")
def health_check():
    return {"status": "ok", "system": "SkillSense AI FastAPI Backend"}

@app.post("/api/auth/login")
async def login(data: UserLogin, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (data.email,))
    user = cursor.fetchone()
    if not user:
        cursor.execute("INSERT INTO users (email, name, role) VALUES (?, ?, ?)", 
                       (data.email, data.email.split('@')[0], data.role))
        db.commit()
        cursor.execute("SELECT * FROM users WHERE id = ?", (cursor.lastrowid,))
        user = cursor.fetchone()
    elif data.role and user["role"] != data.role:
        cursor.execute("UPDATE users SET role = ? WHERE id = ?", (data.role, user["id"]))
        db.commit()
        cursor.execute("SELECT * FROM users WHERE id = ?", (user["id"],))
        user = cursor.fetchone()
    
    return dict(user)

@app.get("/api/users")
async def get_users(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM users")
    return [dict(row) for row in cursor.fetchall()]

@app.get("/api/mentor/system-metrics")
async def get_system_metrics():
    import random
    return {
        "cpu": random.randint(10, 40),
        "memory": random.randint(20, 60),
        "dbIo": random.randint(50, 150),
        "timestamp": datetime.datetime.now().isoformat()
    }

@app.get("/api/mentor/security-audit")
async def get_security_audit(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT COUNT(DISTINCT user_id) as count FROM sessions WHERE timestamp > datetime('now', '-30 minutes')")
    active_sessions = cursor.fetchone()["count"]
    
    unusual_activity = [
        {"id": 1, "type": "Multiple Failed Logins", "user": "unknown@example.com", "severity": "Medium", "time": "2 mins ago"},
        {"id": 2, "type": "Rapid Quiz Completion", "user": "student_a@example.com", "severity": "Low", "time": "15 mins ago"}
    ]
    
    return {
        "activeSessions": active_sessions or 0,
        "unusualActivity": unusual_activity,
        "threats": 0
    }

@app.get("/api/mentor/settings")
async def get_settings(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM mentor_settings")
    settings = cursor.fetchall()
    return {s["key"]: s["value"] for s in settings}

@app.post("/api/mentor/settings")
async def update_settings(data: SettingsUpdate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    for key, value in data.settings.items():
        cursor.execute("INSERT OR REPLACE INTO mentor_settings (key, value) VALUES (?, ?)", (key, str(value)))
    db.commit()
    return {"success": True}

@app.get("/api/mentor/all-alerts")
async def get_all_alerts(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    
    # 1. AI Dependency Alerts
    cursor.execute("""
        SELECT user_id, AVG(average_ai_probability) as avgProb
        FROM integrity_reports
        GROUP BY user_id
        HAVING avgProb > 60
    """)
    high_ai_users = cursor.fetchall()
    for u in high_ai_users:
        cursor.execute("SELECT name FROM users WHERE id = ?", (u["user_id"],))
        user = cursor.fetchone()
        message = f"Student {user['name'] if user else 'Unknown'} shows {round(u['avgProb'])}% AI dependency across recent quizzes."
        cursor.execute("""
            INSERT INTO alerts (user_id, type, message, severity)
            SELECT ?, 'AI Usage', ?, 'high'
            WHERE NOT EXISTS (
                SELECT 1 FROM alerts 
                WHERE user_id = ? AND message = ? AND timestamp > datetime('now', '-1 day')
            )
        """, (u["user_id"], message, u["user_id"], message))

    # 2. Weak Skill Alerts
    cursor.execute("""
        SELECT qa.user_id, m.title as moduleTitle, u.name
        FROM quiz_attempts qa
        JOIN modules m ON qa.module_id = m.id
        JOIN users u ON qa.user_id = u.id
        WHERE (CAST(qa.score AS REAL) / qa.total_questions) < 0.5
    """)
    failing_students = cursor.fetchall()
    for s in failing_students:
        message = f"Student {s['name']} repeatedly failed {s['moduleTitle']} module."
        cursor.execute("""
            INSERT INTO alerts (user_id, type, message, severity)
            SELECT ?, 'Weak Skill', ?, 'medium'
            WHERE NOT EXISTS (
                SELECT 1 FROM alerts 
                WHERE user_id = ? AND message = ? AND timestamp > datetime('now', '-1 day')
            )
        """, (s["user_id"], message, s["user_id"], message))

    # 3. Cognitive Stress Alerts
    cursor.execute("""
        SELECT user_id, burnout_probability, u.name
        FROM cognitive_metrics cm
        JOIN users u ON cm.user_id = u.id
        WHERE burnout_probability > 75
        ORDER BY timestamp DESC
        LIMIT 10
    """)
    stressed_students = cursor.fetchall()
    for s in stressed_students:
        message = f"Student {s['name']} shows high cognitive load during learning sessions."
        cursor.execute("""
            INSERT INTO alerts (user_id, type, message, severity)
            SELECT ?, 'Cognitive Stress', ?, 'high'
            WHERE NOT EXISTS (
                SELECT 1 FROM alerts 
                WHERE user_id = ? AND message = ? AND timestamp > datetime('now', '-1 day')
            )
        """, (s["user_id"], message, s["user_id"], message))
    
    db.commit()

    cursor.execute("""
        SELECT a.*, u.name as userName 
        FROM alerts a
        LEFT JOIN users u ON a.user_id = u.id
        ORDER BY a.timestamp DESC
        LIMIT 50
    """)
    return [dict(row) for row in cursor.fetchall()]

@app.get("/api/mentor/student-analysis/{user_id}")
async def student_analysis(user_id: int, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM cognitive_metrics WHERE user_id = ? ORDER BY timestamp ASC LIMIT 20", (user_id,))
    cognitive = [dict(row) for row in cursor.fetchall()]
    
    cursor.execute("SELECT * FROM integrity_reports WHERE user_id = ? ORDER BY timestamp DESC LIMIT 10", (user_id,))
    integrity = [dict(row) for row in cursor.fetchall()]
    
    cursor.execute("""
        SELECT qa.*, m.title as moduleTitle 
        FROM quiz_attempts qa
        JOIN modules m ON qa.module_id = m.id
        WHERE qa.user_id = ?
        ORDER BY qa.attempt_date ASC
    """, (user_id,))
    performance = [dict(row) for row in cursor.fetchall()]
    
    return {"cognitive": cognitive, "integrity": integrity, "performance": performance}

@app.get("/api/mentor/all-sessions")
async def get_all_sessions(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("""
        SELECT s.*, u.name as userName, m.title as moduleTitle
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        JOIN modules m ON s.module_id = m.id
        ORDER BY s.timestamp DESC
        LIMIT 100
    """)
    return [dict(row) for row in cursor.fetchall()]

@app.post("/api/mentor/courses")
async def create_course(course: CourseCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("INSERT INTO courses (title, description, category, duration_minutes) VALUES (?, ?, ?, ?)",
                   (course.title, course.description, course.category, course.duration_minutes))
    db.commit()
    return {"id": cursor.lastrowid}

@app.post("/api/mentor/modules")
async def create_module(module: ModuleCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("INSERT INTO modules (course_id, title, content, type, duration_minutes, display_order) VALUES (?, ?, ?, ?, ?, ?)",
                   (module.course_id, module.title, module.content, module.type, module.duration_minutes, module.display_order))
    db.commit()
    return {"id": cursor.lastrowid}

@app.get("/api/notes")
async def get_notes(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM notes ORDER BY timestamp DESC")
    return [dict(row) for row in cursor.fetchall()]

@app.post("/api/notes")
async def create_note(note: NoteCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("INSERT INTO notes (title, content, mentor_id, mentor_name) VALUES (?, ?, ?, ?)",
                   (note.title, note.content, note.mentorId, note.mentorName))
    db.commit()
    return {"success": True}

@app.delete("/api/notes/{note_id}")
async def delete_note(note_id: int, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("DELETE FROM notes WHERE id = ?", (note_id,))
    db.commit()
    return {"success": True}

@app.post("/api/sessions")
async def create_session(session: SessionCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("INSERT INTO sessions (user_id, module_id, duration_seconds, focus_score, fatigue_index) VALUES (?, ?, ?, ?, ?)",
                   (session.userId, session.moduleId, session.durationSeconds, session.focusScore, session.fatigueIndex))
    db.commit()
    return {"success": True}

@app.get("/api/analytics/{user_id}")
async def get_analytics(user_id: int, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM cognitive_metrics WHERE user_id = ? ORDER BY timestamp DESC LIMIT 10", (user_id,))
    metrics = [dict(row) for row in cursor.fetchall()]
    
    cursor.execute("""
        SELECT m.title, q.score, q.total_questions, c.category
        FROM quiz_attempts q
        JOIN modules m ON q.module_id = m.id
        JOIN courses c ON m.course_id = c.id
        WHERE q.user_id = ?
    """, (user_id,))
    quizStats = [dict(row) for row in cursor.fetchall()]
    
    # Mock career readiness for now
    roles = [
        {
            "role": "Data Analyst", 
            "score": 65, 
            "skills": ["Python", "SQL", "Statistics", "Power BI"],
            "recommendations": {
                "certifications": [{"name": "Google Data Analytics", "link": "https://coursera.org"}],
                "webinars": [{"name": "Future of BI", "date": "2024-05-20"}],
                "internships": [{"company": "DataCorp", "position": "Junior Analyst", "link": "https://linkedin.com"}]
            }
        }
    ]
    
    return {
        "metrics": metrics,
        "quizStats": quizStats,
        "careerReadiness": roles,
        "recommendedDifficulty": "Intermediate"
    }

@app.get("/api/courses")
async def get_courses(db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM courses")
    return [dict(row) for row in cursor.fetchall()]

@app.get("/api/courses/{course_id}/modules")
async def get_course_modules(course_id: int, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.cursor()
    cursor.execute("SELECT * FROM modules WHERE course_id = ?", (course_id,))
    return [dict(row) for row in cursor.fetchall()]

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
