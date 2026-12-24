"""Daily Task Manager web application powered by FastAPI and SQLite."""

from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from database import Task, get_db, init_db
from schemas import (
    ClearCompletedResponse,
    PriorityLevel,
    TaskCreate,
    TaskListResponse,
    TaskResponse,
    TaskStats,
    TaskStatusFilter,
    TaskUpdate,
)

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure the SQLite database tables exist before serving requests."""
    init_db()
    yield


app = FastAPI(
    title="Daily Task Manager",
    description="A clean full-stack daily task manager built with Python, FastAPI, and SQLite.",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


def _compute_stats(db: Session, scope_date: Optional[date] = None) -> TaskStats:
    """Compute counts across the date scope (or all tasks if scope_date is None)."""
    base_query = select(Task)
    if scope_date is not None:
        base_query = base_query.where(Task.due_date == scope_date)

    subq = base_query.subquery()
    today = date.today()

    row = db.execute(
        select(
            func.count(subq.c.id).label("total"),
            func.sum(case((subq.c.completed.is_(True), 1), else_=0)).label("completed"),
            func.sum(
                case(
                    (
                        (subq.c.completed.is_(False)) & (subq.c.priority == "high"),
                        1,
                    ),
                    else_=0,
                )
            ).label("high_priority_active"),
            func.sum(
                case(
                    (
                        (subq.c.completed.is_(False)) & (subq.c.due_date < today),
                        1,
                    ),
                    else_=0,
                )
            ).label("overdue"),
        )
    ).one()

    total = int(row.total or 0)
    completed = int(row.completed or 0)
    active = total - completed
    percent = round((completed / total) * 100) if total > 0 else 0

    return TaskStats(
        total=total,
        completed=completed,
        active=active,
        percent_complete=percent,
        high_priority_active=int(row.high_priority_active or 0),
        overdue=int(row.overdue or 0),
    )


@app.get("/", include_in_schema=False)
def serve_index() -> FileResponse:
    """Serve the main Daily Task Manager frontend."""
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Simple health check endpoint."""
    return {"status": "ok"}


@app.get("/api/stats", response_model=TaskStats, tags=["Tasks"])
def get_stats(
    due_date: Optional[date] = Query(default=None, description="Optional YYYY-MM-DD date scope."),
    db: Session = Depends(get_db),
) -> TaskStats:
    """Return completion statistics for all tasks or a specific due date."""
    return _compute_stats(db, scope_date=due_date)


@app.get("/api/tasks", response_model=TaskListResponse, tags=["Tasks"])
def list_tasks(
    status_filter: TaskStatusFilter = Query(default="all", alias="status"),
    priority: Optional[PriorityLevel] = Query(default=None),
    due_date: Optional[date] = Query(default=None, description="Filter by due date (YYYY-MM-DD)."),
    q: Optional[str] = Query(default=None, max_length=100, description="Search title or category."),
    db: Session = Depends(get_db),
) -> TaskListResponse:
    """List tasks matching the given filters along with scope statistics."""
    stmt = select(Task)

    if due_date is not None:
        stmt = stmt.where(Task.due_date == due_date)

    if status_filter == "active":
        stmt = stmt.where(Task.completed.is_(False))
    elif status_filter == "completed":
        stmt = stmt.where(Task.completed.is_(True))

    if priority is not None:
        stmt = stmt.where(Task.priority == priority)

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(or_(Task.title.ilike(pattern), Task.category.ilike(pattern)))

    priority_rank = case(
        (Task.priority == "high", 0),
        (Task.priority == "medium", 1),
        else_=2,
    )
    stmt = stmt.order_by(
        Task.completed.asc(),
        Task.due_date.asc(),
        priority_rank.asc(),
        Task.created_at.desc(),
        Task.id.desc(),
    )

    tasks = list(db.scalars(stmt).all())
    stats = _compute_stats(db, scope_date=due_date)
    return TaskListResponse(tasks=tasks, stats=stats)


@app.post(
    "/api/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Tasks"],
)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)) -> Task:
    """Create a new task in SQLite."""
    task = Task(
        title=payload.title,
        priority=payload.priority,
        due_date=payload.due_date,
        category=payload.category,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@app.delete("/api/tasks/completed", response_model=ClearCompletedResponse, tags=["Tasks"])
def clear_completed_tasks(
    due_date: Optional[date] = Query(default=None, description="Optionally clear only this date."),
    db: Session = Depends(get_db),
) -> ClearCompletedResponse:
    """Delete all completed tasks (optionally scoped to a specific date)."""
    stmt = select(Task).where(Task.completed.is_(True))
    if due_date is not None:
        stmt = stmt.where(Task.due_date == due_date)

    completed_tasks = list(db.scalars(stmt).all())
    deleted_count = len(completed_tasks)
    for task in completed_tasks:
        db.delete(task)
    db.commit()
    return ClearCompletedResponse(deleted_count=deleted_count)


@app.get("/api/tasks/{task_id}", response_model=TaskResponse, tags=["Tasks"])
def get_task(task_id: int, db: Session = Depends(get_db)) -> Task:
    """Retrieve a single task by ID."""
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task


@app.patch("/api/tasks/{task_id}", response_model=TaskResponse, tags=["Tasks"])
def update_task(task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)) -> Task:
    """Update one or more fields of an existing task."""
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(task, field, value)

    db.commit()
    db.refresh(task)
    return task


@app.delete("/api/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Tasks"])
def delete_task(task_id: int, db: Session = Depends(get_db)) -> None:
    """Delete a single task by ID."""
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    db.delete(task)
    db.commit()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
