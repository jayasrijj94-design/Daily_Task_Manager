# Daily Task Manager

A full-stack Daily Task Manager web application built using **Python, FastAPI, SQLAlchemy, SQLite, HTML, CSS, and JavaScript**.

## Features

- Create, view, edit, and delete tasks.
- Mark tasks as completed.
- Store tasks permanently using SQLite.
- Set task priority: Low, Medium, High.
- Assign task categories.
- Set task due dates.
- Filter tasks by date and priority.
- Search tasks by title or category.
- View completed and pending task statistics.
- Responsive web interface.
- Interactive API documentation using Swagger UI.

## Technologies Used

- Python
- FastAPI
- SQLAlchemy
- SQLite
- HTML
- CSS
- JavaScript
- Pydantic
- Uvicorn

## Project Structure

```text
Daily_Task_Manager/
│
├── app.py
├── database.py
├── schemas.py
├── requirements.txt
├── README.md
│
└── static/
    ├── index.html
    ├── style.css
    └── script.js
```

## Installation

Install the required dependencies:

```bash
pip install -r requirements.txt
```

## Run the Application

```bash
python app.py
```

Open the application in your browser:

http://127.0.0.1:8000

## API Documentation

Swagger UI:

http://127.0.0.1:8000/docs

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Health check |
| GET | /api/stats | Task statistics |
| GET | /api/tasks | View tasks |
| POST | /api/tasks | Create task |
| GET | /api/tasks/{task_id} | Get a task |
| PATCH | /api/tasks/{task_id} | Update task |
| DELETE | /api/tasks/{task_id} | Delete task |
| DELETE | /api/tasks/completed | Delete completed tasks |

## Database

SQLite is used to store task information, and SQLAlchemy ORM handles database operations.

## Testing

Successfully tested:

- Create task
- Read task
- Update task
- Delete task
- Statistics API
- Database persistence

## Developed By

**Jayasri J J**

MCA Graduate

**Project:** Daily Task Manager Web Application