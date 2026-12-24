# Daily Task Manager (Python)

A full-stack Daily Task Manager web application built with **Python**, **FastAPI**, **SQLAlchemy**, and **SQLite**, featuring a responsive web interface served directly by FastAPI.

## Features

- Create, view, edit inline (double-click task text or click the edit icon), complete, and delete tasks
- Persistent **SQLite** database (`tasks.db`) auto-created on first run
- Task **priority** (`low`, `medium`, `high`), **category**, and **due date**
- **Today**, **All Days**, and specific date filtering
- Status tabs (**All**, **Active**, **Done**), priority filter, and live search
- Daily progress bar, completion badge, and overdue task indicator
- Bulk **Clear done** action
- Interactive OpenAPI documentation at `/docs`

## Project Structure

```text
Daily Task Manager/
├── app.py              # FastAPI app, REST API routes, static file serving
├── database.py         # SQLAlchemy engine, session helper, and Task model
├── schemas.py          # Pydantic validation and response schemas
├── requirements.txt    # Python dependencies
├── README.md           # Documentation
└── static/
    ├── index.html      # Web UI
    ├── style.css       # Responsive styling
    └── script.js       # Frontend logic connected to FastAPI REST API
```

## Quick Start

1. Install dependencies (if not already installed):
   ```powershell
   pip install -r requirements.txt
   ```

2. Run the server:
   ```powershell
   python app.py
   ```
   Or using Uvicorn directly:
   ```powershell
   uvicorn app:app --reload
   ```

3. Open your browser at:
   - App: `http://127.0.0.1:8000`
   - API Docs (Swagger UI): `http://127.0.0.1:8000/docs`

## REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/stats` | Completion statistics (`?due_date=YYYY-MM-DD`) |
| `GET` | `/api/tasks` | List tasks (`status`, `priority`, `due_date`, `q`) |
| `POST` | `/api/tasks` | Create a new task |
| `GET` | `/api/tasks/{task_id}` | Get a single task |
| `PATCH` | `/api/tasks/{task_id}` | Update task fields |
| `DELETE` | `/api/tasks/{task_id}` | Delete a single task |
| `DELETE` | `/api/tasks/completed` | Delete completed tasks (`?due_date=YYYY-MM-DD`) |
