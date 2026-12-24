"""Pydantic schemas for request validation and API responses."""

from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

PriorityLevel = Literal["low", "medium", "high"]
TaskStatusFilter = Literal["all", "active", "completed"]


class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    priority: PriorityLevel = "medium"
    due_date: date = Field(default_factory=date.today)
    category: str = Field(default="General", min_length=1, max_length=40)

    @field_validator("title", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Value must not be empty or whitespace only.")
        return cleaned


class TaskCreate(TaskBase):
    """Payload to create a new task."""


class TaskUpdate(BaseModel):
    """Payload to partially update an existing task."""

    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    completed: Optional[bool] = None
    priority: Optional[PriorityLevel] = None
    due_date: Optional[date] = None
    category: Optional[str] = Field(default=None, min_length=1, max_length=40)

    @field_validator("title", "category")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Value must not be empty or whitespace only.")
        return cleaned


class TaskResponse(BaseModel):
    """Serialized task returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    completed: bool
    priority: PriorityLevel
    due_date: date
    category: str
    created_at: datetime
    updated_at: datetime


class TaskStats(BaseModel):
    """Aggregated completion stats for the selected scope."""

    total: int
    completed: int
    active: int
    percent_complete: int
    high_priority_active: int
    overdue: int


class TaskListResponse(BaseModel):
    """List of tasks along with summary statistics."""

    tasks: list[TaskResponse]
    stats: TaskStats


class ClearCompletedResponse(BaseModel):
    """Result of clearing completed tasks."""

    deleted_count: int
