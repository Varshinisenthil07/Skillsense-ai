import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { createProxyMiddleware } from "http-proxy-middleware";
import { spawn } from "child_process";
import multer from "multer";

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), "uploads", "recordings");
const mentorUploadDir = path.join(process.cwd(), "uploads", "content");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(mentorUploadDir)) {
  fs.mkdirSync(mentorUploadDir, { recursive: true });
}

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dest = req.path.includes('mentor') ? mentorUploadDir : uploadDir;
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

const db = new Database("skillsense.db");

// Initialize Database Schema
db.exec(`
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
    type TEXT, -- 'video', 'notes', 'quiz'
    duration_minutes INTEGER DEFAULT 0,
    FOREIGN KEY(course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS user_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    module_id INTEGER,
    status TEXT, -- 'completed', 'in_progress'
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
    response_time_avg REAL, -- in seconds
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

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    module_id INTEGER,
    duration_seconds INTEGER,
    focus_score REAL,
    video_url TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(module_id) REFERENCES modules(id)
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
`);

// Seed initial data if empty
const tableInfo = db.prepare("PRAGMA table_info(quiz_attempts)").all() as any[];
const hasMouseClicks = tableInfo.some(col => col.name === 'mouse_clicks');
const userTableInfo = db.prepare("PRAGMA table_info(users)").all() as any[];
const hasRole = userTableInfo.some(col => col.name === 'role');
const courseCount = db.prepare("SELECT COUNT(*) as count FROM courses").get() as any;
const courseTableInfo = db.prepare("PRAGMA table_info(courses)").all() as any[];
const hasDuration = courseTableInfo.some(col => col.name === 'duration_minutes');

const sessionTableInfo = db.prepare("PRAGMA table_info(sessions)").all() as any[];
const hasVideoUrl = sessionTableInfo.some(col => col.name === 'video_url');

if (!hasDuration || !hasRole || !hasVideoUrl || courseCount.count < 15) {
  // Drop and recreate to ensure schema updates (like new columns) are applied
  db.exec(`
    DROP TABLE IF EXISTS quiz_attempts;
    DROP TABLE IF EXISTS cognitive_metrics;
    DROP TABLE IF EXISTS user_progress;
    DROP TABLE IF EXISTS modules;
    DROP TABLE IF EXISTS courses;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS integrity_reports;
    DROP TABLE IF EXISTS sessions;
    DROP TABLE IF EXISTS notes;
  `);
  
  // Re-initialize schema
  db.exec(`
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
      type TEXT, -- 'video', 'notes', 'quiz'
      duration_minutes INTEGER DEFAULT 0,
      FOREIGN KEY(course_id) REFERENCES courses(id)
    );

    CREATE TABLE IF NOT EXISTS user_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      module_id INTEGER,
      status TEXT, -- 'completed', 'in_progress'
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
      response_time_avg REAL, -- in seconds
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

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      module_id INTEGER,
      duration_seconds INTEGER,
      focus_score REAL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id),
      FOREIGN KEY(module_id) REFERENCES modules(id)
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
      type TEXT, -- 'ai_dependency', 'weak_skill', 'cognitive_stress'
      message TEXT,
      severity TEXT, -- 'low', 'medium', 'high'
      is_read INTEGER DEFAULT 0,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    -- Ensure modules have an order column
    ALTER TABLE modules ADD COLUMN display_order INTEGER DEFAULT 0;
  `);

  // Initialize default mentor settings
  const settings = [
    { key: 'integrity_sensitivity', value: 'Medium' },
    { key: 'cognitive_threshold', value: '70' },
    { key: 'burnout_sensitivity', value: 'High' },
    { key: 'difficulty_multiplier', value: '1.0' }
  ];
  const insertSetting = db.prepare("INSERT OR IGNORE INTO mentor_settings (key, value) VALUES (?, ?)");
  settings.forEach(s => insertSetting.run(s.key, s.value));
  
  const insertCourse = db.prepare("INSERT INTO courses (title, description, category, duration_minutes) VALUES (?, ?, ?, ?)");
  const insertModule = db.prepare("INSERT INTO modules (course_id, title, content, type, duration_minutes) VALUES (?, ?, ?, ?, ?)");

  const c1 = insertCourse.run("Data Analytics: Real World Case Studies", "Solve actual business problems using data.", "Data Analyst", 120);
  insertModule.run(c1.lastInsertRowid, "E-commerce Sales Analysis", "### Problem: Conversion Drop-off\nA retail giant noticed a 15% drop in conversion rates. \n\n#### Your Task:\nIdentify the bottleneck in the checkout funnel using Python and SQL. \n\n#### Key Steps:\n1. **Data Collection**: Extract session logs from the `user_events` table.\n2. **Funnel Analysis**: Calculate the drop-off rate at each step: `Home -> Search -> Product -> Cart -> Checkout -> Success`.\n3. **Hypothesis**: If the drop-off is highest at `Cart -> Checkout`, check for technical errors or shipping cost surprises.\n\n---\n#### Further Reading:\n- [Google Analytics: Funnel Visualization](https://support.google.com/analytics/answer/2976313)\n- [Python Pandas: GroupBy Documentation](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.groupby.html)", "notes", 30);
  insertModule.run(c1.lastInsertRowid, "Customer Churn Prediction", "### Problem: Telecom Churn\nA telecom company is losing customers to competitors. \n\n#### Your Task:\nUse logistic regression to predict which customers are likely to churn.\n\n#### Key Features to Analyze:\n- **Tenure**: How long they've been with the company.\n- **Contract Type**: Month-to-month vs. Yearly.\n- **Monthly Charges**: Higher charges often lead to churn.\n- **Support Tickets**: Frequent complaints are a strong indicator.\n\n---\n#### Further Reading:\n- [Scikit-Learn: Logistic Regression Guide](https://scikit-learn.org/stable/modules/linear_model.html#logistic-regression)\n- [Churn Rate Calculation Guide](https://www.investopedia.com/terms/c/churnrate.asp)", "notes", 45);
  insertModule.run(c1.lastInsertRowid, "Data Analytics Quiz: Case Study", JSON.stringify([
    { q: "In a checkout funnel analysis, which metric is most critical for identifying technical friction?", a: ["Average Session Duration", "Step-to-Step Conversion Rate", "Total Page Views", "User Demographics"], correct: 1 },
    { q: "Which SQL clause would you use to find the top 5 products by revenue in the last quarter?", a: ["GROUP BY with ORDER BY DESC LIMIT 5", "WHERE with SORT BY", "HAVING with TOP 5", "SELECT DISTINCT"], correct: 0 },
    { q: "A churn model shows high accuracy but low recall. What does this mean for the business?", a: ["The model is perfect", "The model misses many customers who actually churn", "The model predicts too many false positives", "The model is too slow"], correct: 1 },
    { q: "Which visualization is best for showing the drop-off in a multi-step process?", a: ["Pie Chart", "Funnel Chart", "Scatter Plot", "Box Plot"], correct: 1 }
  ]), "quiz", 15);

  const c2 = insertCourse.run("AI Engineering: Production Systems", "Building and deploying AI that works.", "AI Engineer", 180);
  insertModule.run(c2.lastInsertRowid, "Optimizing LLM Inference", "### Problem: High Latency\nYour startup's chatbot is too slow. \n\n#### Solution: Quantization & Caching\n1. **Quantization**: Convert weights from FP32 to INT8. This reduces memory usage by 4x.\n2. **KV-Caching**: Store previous token computations to avoid redundant processing.\n3. **Batching**: Process multiple requests simultaneously to improve throughput.\n\n---\n#### Further Reading:\n- [Hugging Face: Quantization Methods](https://huggingface.co/docs/optimum/concept_guides/quantization)\n- [NVIDIA: FasterTransformer Documentation](https://github.com/NVIDIA/FasterTransformer)", "notes", 40);
  insertModule.run(c2.lastInsertRowid, "AI System Quiz: Scalability", JSON.stringify([
    { q: "What is the primary benefit of Quantization in LLMs?", a: ["Increased Accuracy", "Reduced Memory Footprint and Latency", "Better Language Support", "More Training Data"], correct: 1 },
    { q: "When deploying a model to the edge (e.g., mobile), which constraint is most vital?", a: ["Cloud Storage", "Power Consumption and Latency", "Internet Speed", "User Interface"], correct: 1 },
    { q: "What does KV-Caching stand for in Transformer models?", a: ["Key-Value Caching", "Kernel-Vector Caching", "Knowledge-Value Caching", "Key-Vector Caching"], correct: 0 }
  ]), "quiz", 20);

  const c3 = insertCourse.run("Embedded Systems: IoT & Hardware", "Design and build smart hardware devices.", "Embedded Engineer", 150);
  insertModule.run(c3.lastInsertRowid, "Microcontroller Basics", "### Introduction to STM32\nEmbedded systems are the heart of IoT. \n\n#### Key Concepts:\n- **GPIO**: General Purpose Input/Output.\n- **I2C/SPI**: Communication protocols for sensors.\n- **Interrupts**: Handling real-time events without polling.\n- **RTOS**: Real-Time Operating Systems for complex task scheduling.\n\n---\n#### Further Reading:\n- [STMicroelectronics: STM32 Education](https://www.st.com/content/st_com/en/support/learning/stm32-education.html)\n- [FreeRTOS: Official Documentation](https://www.freertos.org/Documentation/RTOS_book.html)", "notes", 35);
  insertModule.run(c3.lastInsertRowid, "IoT Connectivity Quiz", JSON.stringify([
    { q: "Which protocol is most suitable for low-power, long-range IoT communication?", a: ["HTTP", "LoRaWAN", "WebSockets", "FTP"], correct: 1 },
    { q: "What is the purpose of a Pull-up resistor in a digital circuit?", a: ["To increase voltage", "To ensure a default HIGH state", "To limit current to an LED", "To store energy"], correct: 1 },
    { q: "In embedded systems, what does 'Polling' mean?", a: ["Asking users for feedback", "Continuously checking a status bit in a loop", "Using an interrupt to handle data", "Measuring the temperature"], correct: 1 }
  ]), "quiz", 15);

  const c4 = insertCourse.run("Deep Learning: Neural Network Architectures", "Master CNNs, RNNs, and Transformers.", "AI Engineer", 240);
  insertModule.run(c4.lastInsertRowid, "Convolutional Neural Networks (CNNs)", "### Image Recognition with CNNs\nCNNs are designed to process pixel data. \n\n#### Architecture Components:\n- **Convolutional Layers**: Feature extraction using filters.\n- **Pooling Layers**: Downsampling to reduce dimensionality.\n- **Fully Connected Layers**: Classification based on extracted features.\n- **Activation Functions**: ReLU is most common for hidden layers.\n\n---\n#### Further Reading:\n- [CS231n: Convolutional Neural Networks for Visual Recognition](https://cs231n.github.io/convolutional-networks/)\n- [TensorFlow: CNN Tutorial](https://www.tensorflow.org/tutorials/images/cnn)", "notes", 50);
  insertModule.run(c4.lastInsertRowid, "Recurrent Neural Networks (RNNs)", "### Sequence Modeling\nRNNs are ideal for time-series and natural language. \n\n#### Key Concepts:\n- **Hidden State**: Memory of previous inputs.\n- **Vanishing Gradient**: The challenge of long-term dependencies.\n- **LSTMs/GRUs**: Specialized RNNs that solve the vanishing gradient problem using gates.\n\n---\n#### Further Reading:\n- [Colah's Blog: Understanding LSTMs](https://colah.github.io/posts/2015-08-Understanding-LSTMs/)\n- [PyTorch: RNN Documentation](https://pytorch.org/docs/stable/generated/torch.nn.RNN.html)", "notes", 50);
  insertModule.run(c4.lastInsertRowid, "Deep Learning Quiz", JSON.stringify([
    { q: "Which layer in a CNN is primarily responsible for feature extraction?", a: ["Pooling Layer", "Convolutional Layer", "Fully Connected Layer", "Dropout Layer"], correct: 1 },
    { q: "What problem do LSTMs specifically address in standard RNNs?", a: ["Overfitting", "Vanishing Gradient Problem", "Slow Training", "High Memory Usage"], correct: 1 },
    { q: "Which activation function is typically used in the output layer of a binary classifier?", a: ["ReLU", "Sigmoid", "Softmax", "Tanh"], correct: 1 }
  ]), "quiz", 20);

  const c5 = insertCourse.run("Cloud Computing: AWS & Azure Architectures", "Scalable infrastructure for modern apps.", "Cloud Architect", 200);
  insertModule.run(c5.lastInsertRowid, "Serverless Computing with AWS Lambda", "### Event-Driven Architecture\nServerless allows you to run code without managing servers. \n\n#### Benefits:\n- **Auto-scaling**: Scales automatically with request volume.\n- **Pay-per-use**: You only pay for the compute time you consume.\n- **Reduced Ops**: No server maintenance or patching.\n\n#### Use Cases:\n- Image processing on S3 upload.\n- Real-time data transformation.\n- Backend for mobile/web apps.\n\n---\n#### Further Reading:\n- [AWS Lambda: Official Product Page](https://aws.amazon.com/lambda/)\n- [Serverless Framework: Getting Started](https://www.serverless.com/framework/docs/getting-started)", "notes", 45);
  insertModule.run(c5.lastInsertRowid, "Cloud Infrastructure Quiz", JSON.stringify([
    { q: "What is the primary characteristic of 'Serverless' computing?", a: ["Servers don't exist", "Developers don't manage the underlying servers", "It's always free", "It only works for small apps"], correct: 1 },
    { q: "Which AWS service is used for scalable object storage?", a: ["EC2", "RDS", "S3", "Lambda"], correct: 2 },
    { q: "In cloud terms, what does 'Elasticity' mean?", a: ["The ability to stretch servers", "The ability to scale resources up and down automatically", "The ability to run any OS", "The ability to connect to any database"], correct: 1 }
  ]), "quiz", 20);

  const c6 = insertCourse.run("Cybersecurity: Network & App Security", "Protecting systems from digital threats.", "Security Engineer", 160);
  insertModule.run(c6.lastInsertRowid, "Web Security: OWASP Top 10", "### Common Vulnerabilities\nUnderstanding how attackers think is key to defense. \n\n#### Top Threats:\n- **SQL Injection**: Injecting malicious SQL queries into inputs.\n- **Cross-Site Scripting (XSS)**: Injecting scripts into web pages viewed by others.\n- **Broken Access Control**: Users accessing data they shouldn't.\n- **Insecure Deserialization**: Exploiting how data is converted back to objects.\n\n---\n#### Further Reading:\n- [OWASP: Top 10 Project](https://owasp.org/www-project-top-ten/)\n- [PortSwigger: Web Security Academy](https://portswigger.net/web-security)", "notes", 40);
  insertModule.run(c6.lastInsertRowid, "Cybersecurity Quiz", JSON.stringify([
    { q: "What is the best defense against SQL Injection?", a: ["Using a Firewall", "Parameterized Queries (Prepared Statements)", "Hiding the Database", "Using complex passwords"], correct: 1 },
    { q: "What does XSS stand for?", a: ["XML Site Scripting", "Cross-Site Scripting", "X-linked System Security", "Extended Server Security"], correct: 1 },
    { q: "Which principle suggests giving users only the minimum access they need?", a: ["Principle of Most Privilege", "Principle of Least Privilege", "Principle of Zero Trust", "Principle of Maximum Security"], correct: 1 }
  ]), "quiz", 20);

  const c7 = insertCourse.run("Full Stack Web: Modern Architectures", "Building end-to-end scalable applications.", "Full Stack Developer", 210);
  insertModule.run(c7.lastInsertRowid, "Microservices vs Monoliths", "### Architectural Patterns\nChoosing the right structure for your application. \n\n#### Monolith:\n- Single codebase, easy to deploy initially.\n- Harder to scale individual components.\n#### Microservices:\n- Decoupled services, independent scaling.\n- Higher operational complexity (service discovery, API gateways).\n\n---\n#### Further Reading:\n- [Microservices.io: Patterns and Best Practices](https://microservices.io/)\n- [Martin Fowler: Microservices Guide](https://martinfowler.com/articles/microservices.html)", "notes", 45);
  insertModule.run(c7.lastInsertRowid, "Full Stack Quiz", JSON.stringify([
    { q: "What is a major advantage of Microservices over Monoliths?", a: ["Simpler Deployment", "Independent Scaling of Components", "Lower Initial Cost", "Easier Debugging"], correct: 1 },
    { q: "Which tool is commonly used for containerizing applications?", a: ["Git", "Docker", "Jenkins", "NPM"], correct: 1 },
    { q: "What does the 'M' in MERN stack stand for?", a: ["MySQL", "MongoDB", "MariaDB", "Memcached"], correct: 1 }
  ]), "quiz", 20);

  const c8 = insertCourse.run("Robotics: Kinematics & Control", "Fundamentals of robot motion and intelligence.", "Robotics Engineer", 300);
  insertModule.run(c8.lastInsertRowid, "Forward & Inverse Kinematics", "### Mathematical Foundations\nKinematics describes the motion of robots without considering forces. \n\n#### Key Concepts:\n- **Forward Kinematics**: Calculating end-effector position from joint angles.\n- **Inverse Kinematics**: Calculating joint angles for a desired end-effector position.\n- **Denavit-Hartenberg (D-H) Parameters**: A standard convention for robot link frames.\n- **Jacobian Matrix**: Relating joint velocities to end-effector velocities.", "notes", 60);
  insertModule.run(c8.lastInsertRowid, "Robotics Control Quiz", JSON.stringify([
    { q: "What is the primary goal of Inverse Kinematics?", a: ["Calculate joint angles for a target position", "Calculate position from joint angles", "Measure motor torque", "Design the robot chassis"], correct: 0 },
    { q: "Which matrix relates joint velocities to Cartesian velocities?", a: ["Rotation Matrix", "Jacobian Matrix", "Identity Matrix", "Inertia Matrix"], correct: 1 },
    { q: "What does a PID controller stand for in robotics?", a: ["Position-Integral-Derivative", "Proportional-Integral-Derivative", "Power-Internal-Data", "Path-Integration-Design"], correct: 1 }
  ]), "quiz", 30);

  const c9 = insertCourse.run("VLSI Design: Digital Circuit Synthesis", "Designing complex integrated circuits.", "VLSI Engineer", 280);
  insertModule.run(c9.lastInsertRowid, "CMOS Fabrication & Logic", "### Transistor Level Design\nVLSI is the process of creating integrated circuits by combining millions of transistors. \n\n#### Key Concepts:\n- **CMOS Technology**: Using N-type and P-type MOSFETs.\n- **Fabrication Steps**: Photolithography, Etching, Doping.\n- **Logic Synthesis**: Converting RTL (Verilog/VHDL) to gate-level netlists.\n- **Static Timing Analysis (STA)**: Ensuring the circuit meets clock speed requirements.", "notes", 55);
  insertModule.run(c9.lastInsertRowid, "VLSI Quiz", JSON.stringify([
    { q: "What is the main advantage of CMOS technology?", a: ["High speed", "Low static power consumption", "Simple fabrication", "High voltage tolerance"], correct: 1 },
    { q: "Which step in fabrication uses light to transfer a pattern?", a: ["Etching", "Photolithography", "Doping", "Annealing"], correct: 1 },
    { q: "What does RTL stand for in VLSI design?", a: ["Real Time Logic", "Register Transfer Level", "Ready To Load", "Rapid Tool Logic"], correct: 1 }
  ]), "quiz", 25);

  const c10 = insertCourse.run("Software Architecture: Scalable Systems", "Designing robust and maintainable software.", "Software Architect", 220);
  insertModule.run(c10.lastInsertRowid, "Design Patterns & SOLID", "### Clean Code Principles\nSoftware architecture is about making high-level design choices. \n\n#### SOLID Principles:\n- **S**: Single Responsibility.\n- **O**: Open/Closed.\n- **L**: Liskov Substitution.\n- **I**: Interface Segregation.\n- **D**: Dependency Inversion.\n\n#### Common Patterns:\n- **Singleton**: One instance only.\n- **Observer**: Pub/Sub model.\n- **Factory**: Object creation logic abstraction.", "notes", 45);
  insertModule.run(c10.lastInsertRowid, "Architecture Quiz", JSON.stringify([
    { q: "Which SOLID principle states that a class should have only one reason to change?", a: ["Open/Closed", "Single Responsibility", "Dependency Inversion", "Interface Segregation"], correct: 1 },
    { q: "Which design pattern is best for implementing a notification system?", a: ["Singleton", "Observer", "Factory", "Strategy"], correct: 1 },
    { q: "What is the primary goal of the 'Dependency Inversion' principle?", a: ["To make code faster", "To reduce coupling between high-level and low-level modules", "To use more dependencies", "To hide implementation details"], correct: 1 }
  ]), "quiz", 20);

  // Course 11: Embedded Systems
  const c11 = insertCourse.run("Embedded Systems: RTOS & Drivers", "Design and development of real-time embedded systems and device drivers.", "Embedded Engineer", 360);
  insertModule.run(c11.lastInsertRowid, "Introduction to RTOS", "Concepts of Real-Time Operating Systems, task scheduling, and inter-process communication.", "notes", 60);
  insertModule.run(c11.lastInsertRowid, "Device Driver Development", "Writing drivers for GPIO, UART, I2C, and SPI interfaces.", "notes", 90);
  insertModule.run(c11.lastInsertRowid, "Interrupt Handling", "Understanding interrupt service routines and priority management.", "video", 45);
  insertModule.run(c11.lastInsertRowid, "Memory Management in Embedded", "Static vs dynamic allocation, stack and heap management in constrained environments.", "notes", 75);
  insertModule.run(c11.lastInsertRowid, "Embedded Project", "Building a simple RTOS-based application.", "quiz", 90);

  // Course 12: Data Structures & Algorithms
  const c12 = insertCourse.run("Advanced Data Structures & Algorithms", "Mastering complex algorithms and data structures for engineering problems.", "Software Architect", 480);
  insertModule.run(c12.lastInsertRowid, "Complexity Analysis", "Big O notation, time and space complexity analysis for engineering applications.", "notes", 60);
  insertModule.run(c12.lastInsertRowid, "Advanced Trees & Graphs", "AVL trees, Red-Black trees, B-trees, and graph traversal algorithms.", "notes", 120);
  insertModule.run(c12.lastInsertRowid, "Dynamic Programming", "Solving optimization problems using DP techniques.", "video", 90);
  insertModule.run(c12.lastInsertRowid, "Greedy Algorithms", "Huffman coding, Prim's and Kruskal's algorithms.", "notes", 90);
  insertModule.run(c12.lastInsertRowid, "Algorithmic Challenges", "Solving real-world engineering algorithmic problems.", "quiz", 120);

  // Course 13: Control Systems Engineering
  const c13 = insertCourse.run("Control Systems Engineering", "Mathematical modeling and analysis of feedback control systems.", "Robotics Engineer", 420);
  insertModule.run(c13.lastInsertRowid, "Mathematical Modeling", "Transfer functions, block diagrams, and signal flow graphs.", "notes", 90);
  insertModule.run(c13.lastInsertRowid, "Time Response Analysis", "First and second-order system responses, steady-state errors.", "video", 90);
  insertModule.run(c13.lastInsertRowid, "Stability Analysis", "Routh-Hurwitz criterion and Root Locus techniques.", "notes", 90);
  insertModule.run(c13.lastInsertRowid, "Frequency Response Analysis", "Bode plots, Nyquist stability criterion.", "notes", 90);
  insertModule.run(c13.lastInsertRowid, "Control System Design", "Designing PID controllers and lead-lag compensators.", "quiz", 60);

  // Course 14: Digital Signal Processing
  const c14 = insertCourse.run("Digital Signal Processing", "Analysis and processing of digital signals and systems.", "VLSI Engineer", 390);
  insertModule.run(c14.lastInsertRowid, "Discrete-Time Signals", "Sampling theorem, aliasing, and discrete-time sequences.", "notes", 60);
  insertModule.run(c14.lastInsertRowid, "Z-Transforms", "Analysis of LTI systems using Z-transforms.", "notes", 90);
  insertModule.run(c14.lastInsertRowid, "Discrete Fourier Transform", "DFT, FFT algorithms and their applications.", "video", 90);
  insertModule.run(c14.lastInsertRowid, "Digital Filter Design", "FIR and IIR filter design techniques.", "notes", 90);
  insertModule.run(c14.lastInsertRowid, "DSP Applications", "### DSP in the Real World\nApplications in audio, image, and communication systems.", "quiz", 60);

  // Course 15: AI Ethics & Academic Integrity
  const c15 = insertCourse.run("AI Ethics & Academic Integrity", "Understanding the ethical use of AI in education and professional work.", "AI Engineer", 120);
  insertModule.run(c15.lastInsertRowid, "The Rise of Generative AI", "### AI in Education\nGenerative AI tools like ChatGPT have transformed how we learn. \n\n#### Key Ethical Considerations:\n- **Originality**: Ensuring your work reflects your own understanding.\n- **Bias**: Recognizing that AI models can inherit human biases.\n- **Transparency**: Disclosing when AI tools are used to assist in research.\n- **Critical Thinking**: Using AI as a mentor, not a replacement for thought.", "notes", 30);
  insertModule.run(c15.lastInsertRowid, "Integrity Assessment", JSON.stringify([
    { 
      q: "Explain in your own words why academic integrity is important in the age of AI. How can AI be used responsibly as a learning assistant without compromising your own critical thinking skills?", 
      type: "open" 
    },
    { 
      q: "Describe a scenario where using AI to complete an assignment would be considered unethical. What are the long-term consequences for a student's professional skill development in such a case?", 
      type: "open" 
    }
  ]), "quiz", 45);

  console.log("Database seeded with comprehensive engineering syllabus.");
}

async function startServer() {
  // Start FastAPI backend
  const fastapi = spawn("python3", ["backend/main.py"]);
  fastapi.stdout.on("data", (data) => console.log(`[FastAPI] ${data}`));
  fastapi.stderr.on("data", (data) => console.error(`[FastAPI Error] ${data}`));

  const app = express();
  app.use(express.json());
  app.use("/uploads", express.static("uploads"));
  
  const PORT = 3001;

  // Auth API (Simplified for Demo)
  app.post("/api/auth/login", (req, res) => {
    try {
      const { email, role } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      let user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
      if (!user) {
        const result = db.prepare("INSERT INTO users (email, name, role) VALUES (?, ?, ?)").run(email, email.split('@')[0], role || 'student');
        user = { id: result.lastInsertRowid.toString(), email, name: email.split('@')[0], role: role || 'student' };
      } else {
        // Ensure ID is string for frontend consistency
        user.id = user.id.toString();
        if (role && user.role !== role) {
          // Update role if explicitly requested (demo convenience)
          db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, user.id);
          user.role = role;
        }
      }
      res.json(user);
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Internal server error during login" });
    }
  });

  // Mentor API: All Users
  app.get("/api/users", (req, res) => {
    const users = db.prepare("SELECT id, email, name, role FROM users WHERE role = 'student'").all();
    res.json(users);
  });

  // Mentor API: Cohort Metrics
  app.get("/api/mentor/cohort-metrics", (req, res) => {
    const totalStudents = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get() as any;
    const activeSessions = db.prepare("SELECT COUNT(DISTINCT user_id) as count FROM sessions WHERE timestamp > datetime('now', '-30 minutes')").get() as any;
    const avgFocus = db.prepare("SELECT AVG(focus_score) as avgFocus FROM cognitive_metrics WHERE timestamp > datetime('now', '-24 hours')").get() as any;
    const aiDependency = db.prepare("SELECT AVG(average_ai_probability) as avgAi FROM integrity_reports WHERE timestamp > datetime('now', '-24 hours')").get() as any;

    res.json({
      totalStudents: totalStudents.count || 0,
      activeLearners: activeSessions.count || 0,
      averageFocusScore: Math.round(avgFocus.avgFocus || 0),
      aiDependencyLevel: Math.round(aiDependency.avgAi || 0)
    });
  });

  // Mentor API: System Metrics (Mocked for Demo)
  app.get("/api/mentor/system-metrics", (req, res) => {
    res.json({
      cpu: Math.floor(Math.random() * 30) + 10,
      memory: Math.floor(Math.random() * 40) + 20,
      dbIo: Math.floor(Math.random() * 100) + 50,
      timestamp: new Date().toISOString()
    });
  });

  // Mentor API: Security Audit
  app.get("/api/mentor/security-audit", (req, res) => {
    const activeSessions = db.prepare("SELECT COUNT(DISTINCT user_id) as count FROM sessions WHERE timestamp > datetime('now', '-30 minutes')").get() as any;
    
    // Get real unusual activity from integrity reports
    const highAiReports = db.prepare(`
      SELECT ir.*, u.name as userName
      FROM integrity_reports ir
      JOIN users u ON ir.user_id = u.id
      WHERE ir.dependency_level = 'High'
      ORDER BY ir.timestamp DESC
      LIMIT 5
    `).all() as any[];

    const unusualActivity = highAiReports.map(r => ({
      id: r.id,
      type: 'High AI Probability',
      user: r.userName,
      severity: 'High',
      time: new Date(r.timestamp).toLocaleTimeString()
    }));

    // Add some mock ones if empty for demo feel
    if (unusualActivity.length === 0) {
      unusualActivity.push({ id: 999, type: 'Multiple Failed Logins', user: 'unknown@example.com', severity: 'Medium', time: '2 mins ago' });
    }

    res.json({
      activeSessions: activeSessions.count || 0,
      unusualActivity,
      threats: highAiReports.length
    });
  });

  // Mentor API: Settings
  app.get("/api/mentor/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM mentor_settings").all();
    const settingsMap = (settings as any[]).reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
    res.json(settingsMap);
  });

  app.post("/api/mentor/settings", (req, res) => {
    const { settings } = req.body;
    const updateSetting = db.prepare("UPDATE mentor_settings SET value = ? WHERE key = ?");
    Object.entries(settings).forEach(([key, value]) => {
      updateSetting.run(String(value), key);
    });
    res.json({ success: true });
  });

  // Mentor API: Alerts
  app.get("/api/mentor/all-alerts", (req, res) => {
    // Generate new alerts dynamically before returning
    generateAlerts();
    
    const alerts = db.prepare(`
      SELECT a.*, u.name as userName 
      FROM alerts a
      LEFT JOIN users u ON a.user_id = u.id
      ORDER BY a.timestamp DESC
      LIMIT 50
    `).all();
    res.json(alerts);
  });

  function generateAlerts() {
    // 1. AI Dependency Alerts
    const highAiUsers = db.prepare(`
      SELECT user_id, AVG(average_ai_probability) as avgProb
      FROM integrity_reports
      GROUP BY user_id
      HAVING avgProb > 60
    `).all() as any[];

    highAiUsers.forEach(u => {
      const user = db.prepare("SELECT name FROM users WHERE id = ?").get(u.user_id) as any;
      const message = `Student ${user?.name || 'Unknown'} shows ${Math.round(u.avgProb)}% AI dependency across recent quizzes.`;
      db.prepare("INSERT INTO alerts (user_id, type, message, severity) SELECT ?, 'ai_dependency', ?, 'high' WHERE NOT EXISTS (SELECT 1 FROM alerts WHERE user_id = ? AND message = ? AND timestamp > datetime('now', '-1 day'))")
        .run(u.user_id, message, u.user_id, message);
    });

    // 2. Weak Skill Alerts
    const failingStudents = db.prepare(`
      SELECT qa.user_id, m.title as moduleTitle, u.name
      FROM quiz_attempts qa
      JOIN modules m ON qa.module_id = m.id
      JOIN users u ON qa.user_id = u.id
      WHERE (CAST(qa.score AS REAL) / qa.total_questions) < 0.5
    `).all() as any[];

    failingStudents.forEach(s => {
      const message = `Student ${s.name} repeatedly failed ${s.moduleTitle} module.`;
      db.prepare("INSERT INTO alerts (user_id, type, message, severity) SELECT ?, 'weak_skill', ?, 'medium' WHERE NOT EXISTS (SELECT 1 FROM alerts WHERE user_id = ? AND message = ? AND timestamp > datetime('now', '-1 day'))")
        .run(s.user_id, message, s.user_id, message);
    });

    // 3. Cognitive Stress Alerts
    const stressedStudents = db.prepare(`
      SELECT user_id, burnout_probability, u.name
      FROM cognitive_metrics cm
      JOIN users u ON cm.user_id = u.id
      WHERE burnout_probability > 75
      ORDER BY timestamp DESC
      LIMIT 10
    `).all() as any[];

    stressedStudents.forEach(s => {
      const message = `Student ${s.name} shows high cognitive load during learning sessions.`;
      db.prepare("INSERT INTO alerts (user_id, type, message, severity) SELECT ?, 'cognitive_stress', ?, 'high' WHERE NOT EXISTS (SELECT 1 FROM alerts WHERE user_id = ? AND message = ? AND timestamp > datetime('now', '-1 day'))")
        .run(s.user_id, message, s.user_id, message);
    });
  }

  // Mentor API: Student Analysis
  app.get("/api/mentor/student-analysis/:userId", (req, res) => {
    const userId = req.params.userId;
    const cognitive = db.prepare("SELECT * FROM cognitive_metrics WHERE user_id = ? ORDER BY timestamp ASC LIMIT 20").all(userId);
    const integrity = db.prepare("SELECT * FROM integrity_reports WHERE user_id = ? ORDER BY timestamp DESC LIMIT 10").all(userId);
    const performance = db.prepare(`
      SELECT qa.*, m.title as moduleTitle 
      FROM quiz_attempts qa
      JOIN modules m ON qa.module_id = m.id
      WHERE qa.user_id = ?
      ORDER BY qa.attempt_date ASC
    `).all(userId);
    
    res.json({ cognitive, integrity, performance });
  });

  // Mentor API: All Sessions
  app.get("/api/mentor/all-sessions", (req, res) => {
    const sessions = db.prepare(`
      SELECT s.*, u.name as userName, m.title as moduleTitle
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      JOIN modules m ON s.module_id = m.id
      ORDER BY s.timestamp DESC
      LIMIT 100
    `).all();
    res.json(sessions);
  });

  // Mentor API: Course Management
  app.post("/api/mentor/courses", (req, res) => {
    const { title, description, category, duration_minutes } = req.body;
    const result = db.prepare("INSERT INTO courses (title, description, category, duration_minutes) VALUES (?, ?, ?, ?)")
      .run(title, description, category, duration_minutes || 0);
    res.json({ id: result.lastInsertRowid });
  });

  app.put("/api/mentor/courses/:id", (req, res) => {
    const { title, description, category, duration_minutes } = req.body;
    db.prepare("UPDATE courses SET title = ?, description = ?, category = ?, duration_minutes = ? WHERE id = ?")
      .run(title, description, category, duration_minutes, req.params.id);
    res.json({ success: true });
  });

  app.post("/api/mentor/modules", (req, res) => {
    const { course_id, title, content, type, duration_minutes, display_order } = req.body;
    const result = db.prepare("INSERT INTO modules (course_id, title, content, type, duration_minutes, display_order) VALUES (?, ?, ?, ?, ?, ?)")
      .run(course_id, title, content, type, duration_minutes || 0, display_order || 0);
    res.json({ id: result.lastInsertRowid });
  });

  app.put("/api/mentor/modules/reorder", (req, res) => {
    const { modules } = req.body; // Array of {id, display_order}
    const update = db.prepare("UPDATE modules SET display_order = ? WHERE id = ?");
    const transaction = db.transaction((items) => {
      for (const item of items) update.run(item.display_order, item.id);
    });
    transaction(modules);
    res.json({ success: true });
  });

  // Mentor API: Notes
  app.get("/api/notes", (req, res) => {
    const notes = db.prepare("SELECT * FROM notes ORDER BY timestamp DESC").all();
    res.json(notes);
  });

  app.post("/api/notes", (req, res) => {
    const { title, content, mentorId, mentorName } = req.body;
    db.prepare("INSERT INTO notes (title, content, mentor_id, mentor_name) VALUES (?, ?, ?, ?)").run(title, content, mentorId, mentorName);
    res.json({ success: true });
  });

  app.delete("/api/notes/:id", (req, res) => {
    db.prepare("DELETE FROM notes WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Mentor API: Integrity Reports
  app.get("/api/integrity_reports/:userId", (req, res) => {
    const reports = db.prepare("SELECT * FROM integrity_reports WHERE user_id = ? ORDER BY timestamp DESC").all();
    res.json(reports);
  });

  // Mentor API: Sessions (Recordings)
  app.get("/api/sessions/:userId", (req, res) => {
    const sessions = db.prepare("SELECT * FROM sessions WHERE user_id = ? ORDER BY timestamp DESC").all();
    res.json(sessions);
  });

  app.post("/api/sessions", (req, res) => {
    const { userId, moduleId, durationSeconds, focusScore, videoUrl } = req.body;
    db.prepare("INSERT INTO sessions (user_id, module_id, duration_seconds, focus_score, video_url) VALUES (?, ?, ?, ?, ?)").run(userId, moduleId, durationSeconds, focusScore, videoUrl);
    res.json({ success: true });
  });

  // Video Upload Endpoint
  app.post("/api/recordings/upload", upload.single("video"), (req: any, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const videoUrl = `/uploads/recordings/${req.file.filename}`;
    res.json({ success: true, videoUrl });
  });

  // Mentor Content Upload Endpoint
  app.post("/api/mentor/upload", upload.single("file"), (req: any, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const fileUrl = `/uploads/content/${req.file.filename}`;
    res.json({ success: true, fileUrl });
  });

  // Mentor API: Alerts
  app.get("/api/mentor/alerts", (req, res) => {
    // High AI Usage Alerts
    const aiAlerts = db.prepare(`
      SELECT u.name, u.id as userId, ir.dependency_level, ir.timestamp
      FROM integrity_reports ir
      JOIN users u ON ir.user_id = u.id
      WHERE ir.dependency_level IN ('High AI Dependency', 'Very High AI Reliance')
      ORDER BY ir.timestamp DESC
      LIMIT 10
    `).all() as any[];

    // Weak Skill Alerts
    const weakSkillAlerts = db.prepare(`
      SELECT u.name, u.id as userId, m.title as moduleTitle, qa.score, qa.total_questions, qa.attempt_date
      FROM quiz_attempts qa
      JOIN users u ON qa.user_id = u.id
      JOIN modules m ON qa.module_id = m.id
      WHERE (CAST(qa.score AS REAL) / qa.total_questions) < 0.5
      ORDER BY qa.attempt_date DESC
      LIMIT 10
    `).all() as any[];

    res.json({ aiAlerts, weakSkillAlerts });
  });

  // Mentor API: Upload Course Content
  app.post("/api/mentor/upload-course", (req, res) => {
    const { title, description, category, modules } = req.body;
    const course = db.prepare("INSERT INTO courses (title, description, category) VALUES (?, ?, ?)").run(title, description, category);
    const courseId = course.lastInsertRowid;

    if (modules && Array.isArray(modules)) {
      const insertModule = db.prepare("INSERT INTO modules (course_id, title, content, type) VALUES (?, ?, ?, ?)");
      modules.forEach((m: any) => {
        insertModule.run(courseId, m.title, m.content, m.type);
      });
    }

    res.json({ success: true, courseId });
  });

  // Courses API
  app.get("/api/courses", (req, res) => {
    const courses = db.prepare("SELECT * FROM courses").all();
    res.json(courses);
  });

  app.get("/api/courses/:id/modules", (req, res) => {
    const modules = db.prepare("SELECT * FROM modules WHERE course_id = ?").all(req.params.id);
    res.json(modules);
  });

  // Quiz Submission & ML Processing
  app.post("/api/quiz/submit", (req, res) => {
    const { userId, moduleId, score, total, responseTime, errorRate, inactivityGaps, mouseClicks, keyPresses } = req.body;
    
    db.prepare(`
      INSERT INTO quiz_attempts (user_id, module_id, score, total_questions, response_time_avg, error_rate, inactivity_gaps, mouse_clicks, key_presses)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, moduleId, score, total, responseTime, errorRate, inactivityGaps, mouseClicks || 0, keyPresses || 0);

    // Calculate Cognitive Metrics (ML Logic)
    // Focus Score: Higher accuracy, lower inactivity, steady activity
    const activityFactor = Math.min(100, ((mouseClicks || 0) + (keyPresses || 0)) / 10); // Normalized activity
    const focusScore = Math.max(0, Math.min(100, (score / total) * 70 + (20 - inactivityGaps * 5) + (activityFactor * 0.1)));
    
    // Fatigue Index: High response time, high inactivity, erratic activity
    const fatigueIndex = Math.min(100, (responseTime / 10) * 30 + (inactivityGaps * 10) + (Math.max(0, 20 - activityFactor * 0.5)));
    
    // Stress Probability: High error rate, high response time, high rapid clicking
    const rapidClickingFactor = (mouseClicks || 0) > 50 ? 20 : 0;
    const stressProbability = Math.min(100, (errorRate * 40) + (responseTime / 5) * 20 + rapidClickingFactor);

    // Burnout Probability: 0.3 * fatigue + 0.2 * response_delay + 0.2 * error_rate + 0.3 * stress
    const burnoutProbability = (0.3 * fatigueIndex) + (0.2 * (responseTime * 5)) + (0.2 * (errorRate * 100)) + (0.3 * stressProbability);

    db.prepare(`
      INSERT INTO cognitive_metrics (user_id, focus_score, fatigue_index, stress_probability, burnout_probability)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, focusScore, fatigueIndex, stressProbability, burnoutProbability);

    res.json({ focusScore, fatigueIndex, stressProbability, burnoutProbability });
  });

  // AI Integrity Analysis API
  app.post("/api/integrity/analyze", (req, res) => {
    const { 
      answerText, 
      typingSpeed, 
      pasteDetected, 
      suddenInsertion, 
      responseTime,
      typingTime, // in ms
      keystrokes
    } = req.body;

    const answerLength = (answerText || "").length;
    
    // FEATURE 1 & 4: Paste and Instant Insertion
    const pasteScore = (pasteDetected || suddenInsertion) ? 100 : 0;
    const instantTextInsertion = suddenInsertion ? 100 : 0;
    
    // FEATURE 2: Typing vs Answer Length Analysis
    // if answer_length > 100 characters and typing_time < 3 seconds -> typing_speed_anomaly = true
    let typingSpeedAnomaly = 0;
    const typingTimeSec = (typingTime || 0) / 1000;
    if (answerLength > 100 && typingTimeSec < 3) typingSpeedAnomaly = 100;
    else if (answerLength > 50 && typingTimeSec < 1.5) typingSpeedAnomaly = 100;
    else if (typingSpeed > 600) typingSpeedAnomaly = 100; // Superhuman CPM

    // FEATURE 3: Response Time Analysis
    // Track time between question load and answer submission.
    // if long complex answer submitted in very short time -> response_time_anomaly = true
    let responseTimeAnomaly = 0;
    if (answerLength > 150 && responseTime < 10) responseTimeAnomaly = 100;
    else if (answerLength > 50 && responseTime < 4) responseTimeAnomaly = 100;

    // Vocabulary complexity (heuristic: avg word length)
    const words = (answerText || "").split(/\s+/).filter(Boolean);
    const avgWordLength = words.length > 0 ? words.reduce((acc: number, w: string) => acc + w.length, 0) / words.length : 0;
    const vocabularyComplexity = avgWordLength > 6.5 ? Math.min(100, (avgWordLength / 8) * 100) : 0;

    // FEATURE 5: Improved AI Probability Calculation
    // ai_probability = 0.30 * paste_detected + 0.20 * typing_speed_anomaly + 0.20 * response_time_anomaly + 0.15 * instant_text_insertion + 0.15 * vocabulary_complexity
    const aiProbabilityScore = (0.30 * pasteScore) + 
                               (0.20 * typingSpeedAnomaly) + 
                               (0.20 * responseTimeAnomaly) + 
                               (0.15 * instantTextInsertion) + 
                               (0.15 * vocabularyComplexity);

    const score = Math.min(100, Math.round(aiProbabilityScore));
    
    // FEATURE 7: Debug Logging
    console.log(`[INTEGRITY DEBUG] Analysis for answer: "${answerText.substring(0, 30)}..."`);
    console.log(`- paste_detected: ${pasteDetected || suddenInsertion}`);
    console.log(`- typing_speed_anomaly: ${typingSpeedAnomaly > 0}`);
    console.log(`- response_time_anomaly: ${responseTimeAnomaly > 0}`);
    console.log(`- instant_text_insertion: ${instantTextInsertion > 0}`);
    console.log(`- ai_probability: ${score}`);

    let classification = "Student Written";
    if (score > 70) classification = "Highly Likely AI Generated";
    else if (score > 40) classification = "Possibly AI Assisted";

    let analysisReason = "Normal typing behavior detected.";
    if (pasteDetected || suddenInsertion) analysisReason = "Large text insertion detected.";
    else if (typingSpeedAnomaly > 0) analysisReason = "Unusually high typing speed or anomaly.";
    else if (responseTimeAnomaly > 0) analysisReason = "Response time too short for answer length.";

    res.json({
      aiProbabilityScore: score,
      classification,
      analysisReason
    });
  });

  // AI Dependency Trend API
  app.get("/api/integrity/dependency/:userId", (req, res) => {
    // This would ideally aggregate from Firestore, but for the demo we provide structured mock data
    // that matches the user's request example.
    res.json({
      aiDependencyScore: 42,
      dependencyLevel: "Moderate AI Use",
      trend: [
        { name: "Quiz 1", score: 65 },
        { name: "Quiz 2", score: 54 },
        { name: "Quiz 3", score: 42 }
      ]
    });
  });

  // Weak Concept Detector API
  app.get("/api/integrity/weak-concepts/:userId", (req, res) => {
    res.json({
      weakConcepts: ["SQL Joins", "Overfitting in Machine Learning", "Database Normalization"],
      recommendations: [
        "Practice SQL join exercises",
        "Build a small database project",
        "Review normalization concepts"
      ]
    });
  });

  // Dashboard Metrics
  app.get("/api/analytics/:userId", (req, res) => {
    const metrics = db.prepare(`
      SELECT * FROM cognitive_metrics 
      WHERE user_id = ? 
      ORDER BY timestamp DESC 
      LIMIT 10
    `).all(req.params.userId);

    const quizStats = db.prepare(`
      SELECT m.title, q.score, q.total_questions, c.category
      FROM quiz_attempts q
      JOIN modules m ON q.module_id = m.id
      JOIN courses c ON m.course_id = c.id
      WHERE q.user_id = ?
    `).all(req.params.userId) as any[];

    // Dynamic Career Readiness Calculation
    const careerReadiness = [
      { 
        role: 'Data Analyst', 
        skills: ['Python', 'SQL', 'Statistics', 'Power BI'],
        recommendations: {
          certifications: [
            { name: "Google Data Analytics Professional Certificate", link: "https://www.coursera.org/professional-certificates/google-data-analytics" },
            { name: "Microsoft Certified: Power BI Data Analyst Associate", link: "https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/" }
          ],
          webinars: [
            { name: "Data Visualization Best Practices", date: "2024-04-15", link: "#" },
            { name: "Advanced SQL for Data Science", date: "2024-04-22", link: "#" }
          ],
          internships: [
            { company: "Google", position: "Data Analyst Intern", link: "https://www.google.com/about/careers/students/" },
            { company: "Amazon", position: "Business Intelligence Intern", link: "https://www.amazon.jobs/en/teams/internships-for-students" }
          ]
        }
      },
      { 
        role: 'AI Engineer', 
        skills: ['Python', 'ML', 'Deep Learning', 'TensorFlow'],
        recommendations: {
          certifications: [
            { name: "DeepLearning.AI TensorFlow Developer Professional Certificate", link: "https://www.coursera.org/professional-certificates/tensorflow-in-practice" },
            { name: "AWS Certified Machine Learning - Specialty", link: "https://aws.amazon.com/certification/certified-machine-learning-specialty/" }
          ],
          webinars: [
            { name: "Generative AI in Production", date: "2024-04-18", link: "#" },
            { name: "Scaling LLMs with Kubernetes", date: "2024-05-02", link: "#" }
          ],
          internships: [
            { company: "NVIDIA", position: "Deep Learning Intern", link: "https://www.nvidia.com/en-us/about-nvidia/careers/students/" },
            { company: "OpenAI", position: "Research Intern", link: "https://openai.com/careers" }
          ]
        }
      },
      { 
        role: 'Embedded Engineer', 
        skills: ['C', 'Microcontrollers', 'IoT', 'PCB'],
        recommendations: {
          certifications: [
            { name: "Arm Accredited Engineer (AAE)", link: "https://www.arm.com/resources/education/accreditation" },
            { name: "Introduction to Embedded Systems Software and Development", link: "https://www.coursera.org/learn/introduction-embedded-systems" }
          ],
          webinars: [
            { name: "RTOS Optimization Techniques", date: "2024-04-20", link: "#" },
            { name: "Low Power IoT Design", date: "2024-05-10", link: "#" }
          ],
          internships: [
            { company: "Intel", position: "Embedded Software Intern", link: "https://www.intel.com/content/www/us/en/jobs/locations/united-states/students/internships.html" },
            { company: "Tesla", position: "Firmware Engineering Intern", link: "https://www.tesla.com/careers/internships" }
          ]
        }
      },
      { 
        role: 'Cloud Architect', 
        skills: ['AWS', 'Azure', 'Serverless', 'Infrastructure'],
        recommendations: {
          certifications: [
            { name: "AWS Certified Solutions Architect – Associate", link: "https://aws.amazon.com/certification/certified-solutions-architect-associate/" },
            { name: "Microsoft Certified: Azure Solutions Architect Expert", link: "https://learn.microsoft.com/en-us/credentials/certifications/azure-solutions-architect/" }
          ],
          webinars: [
            { name: "Multi-Cloud Strategy for Enterprises", date: "2024-04-25", link: "#" },
            { name: "Cost Optimization in AWS", date: "2024-05-15", link: "#" }
          ],
          internships: [
            { company: "Microsoft", position: "Azure Cloud Intern", link: "https://careers.microsoft.com/students/us/en" },
            { company: "Google Cloud", position: "Cloud Engineering Intern", link: "https://www.google.com/about/careers/students/" }
          ]
        }
      },
      { 
        role: 'Security Engineer', 
        skills: ['Cybersecurity', 'Network Security', 'OWASP', 'SQL Injection'],
        recommendations: {
          certifications: [
            { name: "CompTIA Security+", link: "https://www.comptia.org/certifications/security" },
            { name: "Certified Ethical Hacker (CEH)", link: "https://www.eccouncil.org/programs/certified-ethical-hacker-ceh/" }
          ],
          webinars: [
            { name: "Zero Trust Architecture Deep Dive", date: "2024-04-28", link: "#" },
            { name: "Defending Against Ransomware", date: "2024-05-20", link: "#" }
          ],
          internships: [
            { company: "CrowdStrike", position: "Cybersecurity Intern", link: "https://www.crowdstrike.com/careers/university-internships/" },
            { company: "Palo Alto Networks", position: "Security Research Intern", link: "https://www.paloaltonetworks.com/about-us/careers/early-career" }
          ]
        }
      },
      { 
        role: 'Full Stack Developer', 
        skills: ['Microservices', 'Docker', 'MERN', 'Full Stack'],
        recommendations: {
          certifications: [
            { name: "Meta Full-Stack Engineer Professional Certificate", link: "https://www.coursera.org/professional-certificates/meta-full-stack-engineer" },
            { name: "AWS Certified Developer – Associate", link: "https://aws.amazon.com/certification/certified-developer-associate/" }
          ],
          webinars: [
            { name: "Modern Frontend Architectures", date: "2024-04-30", link: "#" },
            { name: "Building Scalable APIs with Node.js", date: "2024-05-25", link: "#" }
          ],
          internships: [
            { company: "Meta", position: "Software Engineering Intern", link: "https://www.metacareers.com/students/" },
            { company: "Netflix", position: "UI Engineering Intern", link: "https://jobs.netflix.com/students" }
          ]
        }
      }
    ].map(role => {
      const relevantStats = quizStats.filter(s => 
        role.skills.some(skill => s.category.includes(skill) || s.title.includes(skill))
      );
      const score = relevantStats.length > 0
        ? (relevantStats.reduce((acc, curr) => acc + (curr.score / curr.total_questions), 0) / relevantStats.length) * 100
        : 0;
      return { ...role, score: Math.round(score) };
    });

    // Difficulty Recommendation
    const latest = metrics[0] as any;
    let recommendedDifficulty = 'Intermediate';
    if (latest) {
      if (latest.burnout_probability > 60 || latest.fatigue_index > 70) {
        recommendedDifficulty = 'Beginner (Low Cognitive Load)';
      } else if (latest.focus_score > 85) {
        recommendedDifficulty = 'Advanced (High Focus Mode)';
      }
    }

    res.json({ metrics, quizStats, careerReadiness, recommendedDifficulty });
  });

  // Progress Tracking
  app.post("/api/progress", (req, res) => {
    const { userId, moduleId, status } = req.body;
    const existing = db.prepare("SELECT * FROM user_progress WHERE user_id = ? AND module_id = ?").get(userId, moduleId) as any;
    if (existing) {
      db.prepare("UPDATE user_progress SET status = ?, last_accessed = CURRENT_TIMESTAMP WHERE id = ?").run(status, existing.id);
    } else {
      db.prepare("INSERT INTO user_progress (user_id, module_id, status) VALUES (?, ?, ?)").run(userId, moduleId, status);
    }
    res.json({ success: true });
  });

  app.get("/api/progress/:userId", (req, res) => {
    const progress = db.prepare(`
      SELECT p.*, m.course_id 
      FROM user_progress p
      JOIN modules m ON p.module_id = m.id
      WHERE p.user_id = ?
    `).all(req.params.userId);
    res.json(progress);
  });

  app.get("/api/certificates/:userId", (req, res) => {
    const courses = db.prepare("SELECT * FROM courses").all() as any[];
    const progress = db.prepare(`
      SELECT p.*, m.course_id 
      FROM user_progress p
      JOIN modules m ON p.module_id = m.id
      WHERE p.user_id = ? AND p.status = 'completed'
    `).all(req.params.userId) as any[];

    const certificates = courses.map(course => {
      const courseModules = db.prepare("SELECT id FROM modules WHERE course_id = ?").all(course.id) as any[];
      const completedModules = progress.filter(p => p.course_id === course.id);
      const isCompleted = courseModules.length > 0 && completedModules.length === courseModules.length;
      
      if (isCompleted) {
        return {
          courseId: course.id,
          courseTitle: course.title,
          completionDate: completedModules.sort((a, b) => new Date(b.last_accessed).getTime() - new Date(a.last_accessed).getTime())[0].last_accessed,
          certificateId: `CERT-${course.id}-${req.params.userId}`
        };
      }
      return null;
    }).filter(Boolean);

    res.json(certificates);
  });

  // Proxy /api requests to FastAPI (for any routes not handled above)
  app.use("/api", createProxyMiddleware({
    target: "http://127.0.0.1:8000",
    changeOrigin: true,
    on: {
      error: (err, req, res: any) => {
        res.status(502).json({ error: "FastAPI backend not ready yet. Please refresh in a few seconds." });
      }
    }
  }));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve("dist/index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
