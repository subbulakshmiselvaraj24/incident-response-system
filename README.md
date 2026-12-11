# 🛡️ Incident Response Management System

A simple full-stack web application to **report, track and resolve security incidents** (phishing, malware, unauthorized access, data breach, etc.).

## Features
- 📊 Live dashboard (Total / Open / Investigating / Contained / Resolved / Active Critical)
- ➕ Report a new incident (title, description, category, severity, reporter)
- 🔍 Search + filter by status and severity
- 👁️ View incident details with response timeline
- 🔄 Update status: Open → Investigating → Contained → Resolved
- 👤 Assign incident to an analyst
- 📝 Add response notes / actions
- 🗑️ Delete incident
- 💾 Data stored in a JSON file (no database setup needed)

## Tech Stack
| Layer    | Technology                          |
|----------|-------------------------------------|
| Frontend | HTML, CSS, JavaScript (vanilla)     |
| Backend  | Node.js (built-in `http` module)    |
| Storage  | JSON file (`data/incidents.json`)   |

> No `npm install` required. Only Node.js (v14+) is needed.

## Project Structure
```
incident-response-system/
├── server.js            # Backend (REST API + static file server)
├── package.json
├── data/
│   └── incidents.json   # Auto-created with sample data on first run
└── public/              # Frontend
    ├── index.html
    ├── style.css
    └── app.js
```

## How to Run
```bash
git clone https://github.com/<your-username>/incident-response-system.git
cd incident-response-system
node server.js
```
Open **http://localhost:3000** in your browser.

## REST API
| Method | Endpoint                     | Description                         |
|--------|------------------------------|-------------------------------------|
| GET    | `/api/stats`                 | Dashboard counts                    |
| GET    | `/api/incidents`             | List (filters: `q`, `status`, `severity`) |
| POST   | `/api/incidents`             | Create incident                     |
| GET    | `/api/incidents/:id`         | Get one incident                    |
| PUT    | `/api/incidents/:id`         | Update status / severity / assignee |
| POST   | `/api/incidents/:id/notes`   | Add response note                   |
| DELETE | `/api/incidents/:id`         | Delete incident                     |

## Incident Response Lifecycle (used in this project)
1. **Identification** – incident is reported (status: *Open*)
2. **Analysis** – analyst investigates (*Investigating*)
3. **Containment** – threat is isolated (*Contained*)
4. **Eradication & Recovery** – issue fixed (*Resolved*)
5. **Lessons learned** – documented in response notes

## License
MIT
