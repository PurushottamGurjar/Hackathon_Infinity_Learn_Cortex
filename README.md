# 🧠 Infinity Learn Cortex
### AI Decision Engine for Personalized Learning

> **Infinity Learn Cortex** is an AI-powered Decision Engine that continuously analyzes every student's learning behavior and recommends the **Next Best Learning Action (NBLA)**—helping students know **what to study, when to study, and why**.

Built for the **Infinity Learn Hackathon**, Cortex transforms traditional learning from reactive assistance into proactive, personalized guidance.

---

# 🚨 Problem Statement

Most learning platforms provide the same content and reminders to every student.

Students often struggle because they don't know:

- What should I study next?
- Which chapter is my weakest?
- Why am I making repeated mistakes?
- When is the best time for me to study?
- Which concepts should I revise before tomorrow's class?

Generic notifications like **"Time to Study"** or **"Revise Chapter 3"** are often ignored because they lack context.

---

# 💡 Our Solution

Infinity Learn Cortex acts as an **AI Learning Decision Engine** that continuously analyzes:

- Quiz History
- Learning Analytics
- Knowledge Graph
- Student Goals
- Revision History
- Learning Patterns
- Confidence Levels

Using these signals, Cortex predicts the student's learning needs and recommends the **Next Best Learning Action (NBLA).**

Instead of waiting for students to ask questions, Cortex guides them proactively like a personal mentor.

---

# ✨ Core Features

## 🎯 Personalized Learning Roadmap

Every student receives a completely personalized roadmap based on:

- Learning history
- Weak concepts
- Goal
- Previous attempts
- Revision history
- Knowledge graph

---

## 📊 Student Intelligence Engine

Continuously analyzes

- Quiz Accuracy
- Learning Velocity
- Confidence Score
- Weak Concepts
- Strong Concepts
- Revision Frequency
- Subject Performance

to build a complete learning profile.

---

## 🧠 AI Decision Engine (NBLA)

Instead of generic recommendations, Cortex decides:

- 📖 What to study next
- 🎥 Which video to watch
- 📝 Which notes to read
- ❓ Which quiz to solve
- 🔄 Which concepts to revise

Every recommendation comes with an explanation.

Example:

> **Recommendation**
>
> Revise Coulomb's Law for 10 minutes.
>
> **Reason**
>
> Tomorrow's Electrostatics class depends heavily on Coulomb's Law, and your retention score has dropped below 45%.

---

## 📈 Weak Chapter Analysis

Cortex identifies

- Weak Subjects
- Weak Chapters
- Weak Concepts
- Frequently repeated mistakes

using

- Quiz attempts
- Live class activities
- Previous assessments

Students can instantly view these insights on their dashboard.

---

## 🎯 Goal-Based Optimization

Students can define ambitious goals such as

> AIR < 1000

Instead of giving generic study advice, Cortex generates an optimized learning plan using:

- Previous year cutoffs
- Difficulty level
- Subject weightage
- Required percentile
- Current performance

Every recommendation is aligned with the student's target.

---

## 🌐 Knowledge Graph Powered AI

Instead of sending only the student's question to the LLM, Cortex enriches the prompt with:

- Weak Topics
- Previous Attempts
- Quiz History
- Learning Style
- Student Goal
- Knowledge Graph
- Retention Score

This enables highly personalized AI responses.

---

# 🔔 Intelligent Notification Engine

Unlike traditional reminders, every Cortex notification answers one question:

> **Why now?**

---

## 📚 Revision Reminder

Current Apps

> Revise Chapter 3.

Cortex

- Last revision date
- Retention score
- Previous quiz performance
- Upcoming topics

Example

> You're studying Projectile Motion tomorrow.
>
> A quick 10-minute revision of Vectors today will make the lesson much easier.

---

## ⏰ Smart Study Reminder

Instead of

> Time to Study.

Cortex analyzes

- Last 30 days
- Study consistency
- Highest accuracy period

Example

> You usually perform your best around 7 PM.
>
> Let's continue today's 20-minute study plan.

---

## 🔥 Streak Protection

Instead of

> Your streak will end today.

Cortex checks

- Current streak
- Remaining work
- Estimated completion time

Example

> You're only one short revision away from maintaining your 18-day streak.

---

## 🎯 Recommendation Notification

Cortex detects the root cause behind repeated mistakes.

Example

> We found why you're struggling with Rotation.
>
> Your misconceptions originate from Torque.
>
> Spend just 8 minutes revising Torque before attempting the next quiz.

---

## 💪 Confidence Recovery

When confidence decreases after difficult quizzes, Cortex recommends easier questions first.

Example

> Your confidence dropped after two difficult quizzes.
>
> Let's rebuild momentum with three medium-level questions.

---

## 🎓 Before Live Class

Using the Knowledge Graph, Cortex predicts prerequisite knowledge.

Example

Tomorrow's Topic

> Electrostatics

Weak Prerequisite

> Coulomb's Law

Notification

> Spending 10 minutes revising Coulomb's Law today will help you understand tomorrow's class much better.

---

# 📈 Personalized Dashboard

Every student gets an AI-powered dashboard showing:

- 📊 Overall Performance
- 📚 Weak Subjects
- 📖 Weak Chapters
- 🧠 Weak Concepts
- 🎯 Goal Progress
- 📈 Confidence Score
- 🔥 Study Streak
- 📝 Personalized Recommendations
- 🤖 AI Explanation

---

# 🧠 Student Intelligence Architecture

The Student Intelligence Engine processes multiple learning signals to create a comprehensive student profile.

### Inputs

- Quiz History
- Live Activities
- Revision History
- Previous Attempts
- Learning Analytics
- Student Goals
- Knowledge Graph

### Outputs

- Overall Accuracy
- Subject Performance
- Weak Concepts
- Strong Concepts
- Confidence Score
- Learning Velocity
- Retention Score

These outputs are consumed by the AI Decision Engine.

---

# ⚙️ Example Function

```python
get_student_quizzes(student_id)
```

### Purpose

Reads the quiz dataset and returns all quizzes attempted by a student.

Example

```
Student ID: STU001

↓

Returns

Quiz 1
Quiz 2
Quiz 5
Quiz 9
...
```

This function powers

- Overall Accuracy
- Weak Concept Detection
- Strong Concept Detection
- Confidence Score
- Learning Velocity
- AI Decision Engine

---

# 🏗️ High-Level Architecture

```
                    Student Data
                          │
     ┌────────────────────┼────────────────────┐
     │                    │                    │
 Quiz History      Learning Analytics    Student Goals
     │                    │                    │
     └──────────────┬─────┴────────────────────┘
                    │
         Student Intelligence Engine
                    │
     ┌──────────────┼───────────────┐
     │              │               │
 Weak Concepts  Confidence Score  Learning Velocity
     │              │               │
     └──────────────┼───────────────┘
                    │
          Knowledge Graph Engine
                    │
                    ▼
      AI Decision Engine (NBLA)
                    │
      ┌─────────────┼───────────────┐
      │             │               │
 Recommendations  Notifications  AI Explanation
                    │
                    ▼
          Personalized Student Dashboard
```

---

# 🚀 Tech Stack

### Frontend

- React.js
- TypeScript
- Tailwind CSS

### Backend

- Node.js
- Express.js

### Database

- MongoDB

### AI

- Gemini API
- Prompt Engineering
- Knowledge Graph
- AI Decision Engine

---

# 🎯 Vision

We believe learning platforms shouldn't just answer questions—they should anticipate them.

Infinity Learn Cortex transforms education from **reactive learning** to **predictive, personalized mentorship**, ensuring every student receives the right guidance at the right time.

---

# 👥 Team

Developed as part of the **Infinity Learn Hackathon**.

---

# ⭐ Our Mission

> **One AI Mentor for Every Student.**

Rather than simply answering questions, **Infinity Learn Cortex** continuously analyzes learning behavior and delivers the **Next Best Learning Action (NBLA)**—helping every student learn smarter, stay motivated, and achieve their goals.#   H a c k a t h o n _ I n f i n i t y _ L e a r n _ C o r t e x  
 