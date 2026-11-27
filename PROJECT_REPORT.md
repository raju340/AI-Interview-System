# AI INTERVIEW SYSTEM
## Software Development Project Report

**Project Title:** AI Interview System  
**Project Type:** Web-Based AI Interview Preparation and Evaluation Platform  
**Prepared for:** Software Development Course  
**Technology:** HTML, CSS, JavaScript, Node.js built-in HTTP server, local JSON database, optional Google Gemini API

---

## 1. Abstract
The AI Interview System is a web-based application designed to help students, fresh graduates, and job seekers prepare for interviews. The system generates interview questions according to a selected job role, interview type, and difficulty level. Users submit written answers and receive AI-generated scores, feedback, and improvement suggestions. The application stores interview records so users can review their previous performance. An administrator dashboard provides a basic overview of users and interview activity. The system combines a responsive web interface, secure account authentication, database storage, and a generative AI service in one platform.

## 2. Introduction
Interview preparation is an important part of academic and professional development. Many candidates have limited access to a personal interview coach or structured practice opportunities. This project proposes an accessible online system that allows users to practice independently and receive immediate, structured feedback. The system is intended as a learning aid rather than a replacement for a human interviewer.

## 3. Problem Statement
Candidates often find it difficult to identify suitable interview questions, assess the quality of their answers, and track improvement over time. Traditional preparation resources may provide questions but do not always offer personalized feedback. The proposed system addresses these challenges through role-based question generation, AI-assisted answer evaluation, and interview history management.

## 4. Objectives
- Develop a responsive and user-friendly interview practice website.
- Allow users to create accounts and securely sign in.
- Generate interview questions based on role, type, and difficulty.
- Evaluate written answers using a generative AI service.
- Provide scores and constructive feedback for each answer.
- Save completed sessions and allow users to review previous results.
- Provide administrators with a basic system overview.

## 5. Scope of the Project
The current system supports user registration, login, role-based question generation, written answer submission, AI evaluation, score display, interview history, and an administrator overview. The system is designed for browser access on desktop and mobile devices. Audio/video interviews, speech recognition, facial analysis, recruitment integrations, and automated candidate hiring decisions are outside the current scope and may be considered future enhancements.

## 6. Existing System and Proposed System
**Existing approach:** Candidates commonly use static question lists, videos, or practice with another person. Feedback and progress tracking may be inconsistent.

**Proposed approach:** A single web application generates questions for a chosen role, collects written answers, evaluates responses through AI, and stores results for later review. This makes practice more structured and accessible.

## 7. Main Modules
1. **Authentication Module:** Registration, login, password hashing, and session token validation.
2. **Dashboard Module:** Summary of total sessions, completed sessions, average score, and recent activity.
3. **Interview Setup Module:** Selection of role/subject, interview type, difficulty, and question count.
4. **Question Generation Module:** Uses Google Gemini to generate relevant interview questions.
5. **Answer Submission Module:** Collects written responses to all questions in a session.
6. **AI Evaluation Module:** Scores each answer and produces feedback and an overall assessment.
7. **History Module:** Stores and displays a user's previous interview sessions and results.
8. **Admin Module:** Displays registered-user count, interview count, completed sessions, and recent activity.

## 8. Technology Stack
| Layer | Technology | Purpose |
|---|---|---|
| Frontend | HTML5, CSS3, JavaScript | User interface and interaction |
| Backend | Node.js built-in HTTP server | API and application logic |
| Database | Local JSON file (`data/database.json`) | User and interview data storage |
| AI Service | Google Gemini API | Question generation and answer evaluation |
| Authentication | Node.js scrypt and HMAC-SHA256 signed tokens | Password hashing and protected routes |
| Hosting | Render or compatible Node hosting | Public deployment |

## 9. System Requirements
**Hardware:** A computer or smartphone with a modern web browser and internet connection. A development computer is recommended for setup.

**Software:** Node.js 18 or later and a modern browser. npm is only needed to run the included test command. A Gemini API key is optional; the local demo includes built-in questions and a practice-evaluation fallback.

## 10. Functional Requirements
- The system shall allow a new user to register with name, email, and password.
- The system shall authenticate registered users.
- The system shall allow a user to configure an interview session.
- The system shall generate questions using the selected configuration.
- The system shall require answers to all questions before submission.
- The system shall evaluate answers and return scores and feedback.
- The system shall store and retrieve the user's interview history.
- The system shall restrict administrator data to an administrator account.

## 11. Non-Functional Requirements
- **Usability:** The interface should be simple and responsive.
- **Security:** Passwords are hashed; protected API routes require a signed token; API keys remain on the server.
- **Performance:** The application should return normal page and database responses promptly; AI response time depends on the external AI service.
- **Reliability:** Errors from missing configuration or AI failures should be reported without exposing secret values.
- **Maintainability:** Frontend, backend, and data models are separated into understandable files.

## 12. Database Design
**User collection:** name, email, password hash, role, createdAt, updatedAt.

**Interview collection:** user reference, roleTitle, interviewType, difficulty, questions (question, answer, score, feedback), totalScore, overallFeedback, status, createdAt, updatedAt.

Relationship: One user can have many interview records. Each interview contains multiple question-and-answer evaluation records.

## 13. System Workflow
1. User opens the website and registers or logs in.
2. User selects a job role, interview type, difficulty, and number of questions.
3. Backend requests questions from the Gemini API.
4. Generated questions are saved in the local JSON database and displayed to the user.
5. User writes an answer for each question and submits the session.
6. Backend sends the question-and-answer set to Gemini for evaluation.
7. Scores and feedback are saved in the local JSON database.
8. User views the result and can revisit it from interview history.

## 14. Security and Privacy Considerations
Passwords are stored using Node.js scrypt hashing, not plain text. Authentication uses HMAC-SHA256 signed bearer tokens. API secrets are configured as server environment variables and must not be placed in browser JavaScript or committed to a public repository. The project should use HTTPS in production. Only necessary interview data should be collected, and users should avoid entering highly sensitive personal information into practice answers. Administrator credentials must be changed before deployment.

## 15. Limitations
When a valid Gemini API key is configured, the quality of generated questions and evaluations depends on the external AI model and the clarity of user answers. Without a key, the application uses built-in questions and a basic practice-scoring fallback; this fallback is not equivalent to a generative AI assessment. AI scores are indicative practice scores, not objective or certified measurements. The initial version supports written-answer evaluation only. Availability and response speed also depend on hosting, database, internet connection, and third-party API limits.

## 16. Future Enhancements
- Voice-based interview practice and speech-to-text.
- Optional timed interview sessions.
- More detailed performance analytics and progress charts.
- Downloadable PDF performance reports.
- Question banks by academic subject and industry.
- Multilingual interview practice.
- More advanced administrator controls and audit logs.

## 17. Conclusion
The AI Interview System provides a structured environment for interview preparation by combining role-based question generation, written-answer evaluation, feedback, and session history. It demonstrates the practical integration of frontend development, backend APIs, local data persistence, authentication, and optional generative AI. The system can be expanded with additional assessment and analytics features in future versions.

## 18. References
- Node.js Documentation: https://nodejs.org/docs
- Google AI for Developers: https://ai.google.dev/gemini-api/docs

## Implementation and Test Notes

This packaged demo uses Node.js built-in modules and does not require third-party npm packages or MongoDB. Data is stored in `data/database.json`. The automated smoke test (`npm test`) checks server startup, the landing page, health endpoint, registration, duplicate-email protection, authenticated profile, interview creation, history and detail endpoints, answer submission and evaluation, duplicate submission protection, student/admin authorization, admin login and overview, and invalid-token rejection. A passing smoke test confirms these tested HTTP workflows in the local demo environment; it does not certify a live Gemini API key or public cloud deployment.
