(() => {
  const API_BASE = "/api/tasks";

  const elements = {
    currentDate: document.getElementById("current-date"),
    progressBadge: document.getElementById("progress-badge"),
    progressBarContainer: document.getElementById("progress-bar-container"),
    progressFill: document.getElementById("progress-fill"),
    progressText: document.getElementById("progress-text"),
    overduePill: document.getElementById("overdue-pill"),
    taskForm: document.getElementById("task-form"),
    taskInput: document.getElementById("task-input"),
    taskPriority: document.getElementById("task-priority"),
    taskCategory: document.getElementById("task-category"),
    taskDueDate: document.getElementById("task-due-date"),
    addBtn: document.getElementById("add-btn"),
    inputError: document.getElementById("input-error"),
    scopeButtons: Array.from(document.querySelectorAll(".scope-btn")),
    filterDate: document.getElementById("filter-date"),
    searchInput: document.getElementById("search-input"),
    filterButtons: Array.from(document.querySelectorAll(".filter-btn")),
    filterPriority: document.getElementById("filter-priority"),
    countAll: document.getElementById("count-all"),
    countActive: document.getElementById("count-active"),
    countCompleted: document.getElementById("count-completed"),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    taskList: document.getElementById("task-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptySubtitle: document.getElementById("empty-subtitle"),
    connectionDot: document.getElementById("connection-dot"),
    connectionLabel: document.getElementById("connection-label"),
    toast: document.getElementById("toast"),
  };

  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  const state = {
    tasks: [],
    stats: {
      total: 0,
      completed: 0,
      active: 0,
      percent_complete: 0,
      high_priority_active: 0,
      overdue: 0,
    },
    statusFilter: "all",
    priorityFilter: "",
    scope: "today", // "today" | "all" | "date"
    selectedDate: getTodayISO(),
    searchQuery: "",
    editingId: null,
    isLoading: false,
  };

  let toastTimer = null;
  let searchDebounce = null;

  function showToast(message, isError = false) {
    if (toastTimer) clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.toggle("error", isError);
    elements.toast.hidden = false;
    toastTimer = setTimeout(() => {
      elements.toast.hidden = true;
    }, 2600);
  }

  function setConnectionState(online) {
    elements.connectionDot.classList.toggle("offline", !online);
    elements.connectionLabel.textContent = online
      ? "Connected to Python FastAPI + SQLite"
      : "Cannot reach backend server";
  }

  function showError(message) {
    elements.inputError.textContent = message;
    elements.taskInput.classList.toggle("has-error", Boolean(message));
  }

  function formatToday() {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatDateLabel(dateStr) {
    if (!dateStr) return "";
    const today = getTodayISO();
    if (dateStr === today) return "Today";

    const [y, m, d] = dateStr.split("-").map(Number);
    const parsed = new Date(y, m - 1, d);
    if (Number.isNaN(parsed.getTime())) return dateStr;

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    if (dateStr === tomorrowISO) return "Tomorrow";

    return parsed.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }

  function formatTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function getActiveScopeDate() {
    if (state.scope === "today") return getTodayISO();
    if (state.scope === "date" && state.selectedDate) return state.selectedDate;
    return null;
  }

  async function apiRequest(url, options = {}) {
    try {
      const response = await fetch(url, {
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
        ...options,
      });

      setConnectionState(true);

      if (!response.ok) {
        let detail = `Request failed (${response.status})`;
        try {
          const body = await response.json();
          if (body && typeof body.detail === "string") {
            detail = body.detail;
          } else if (body && Array.isArray(body.detail) && body.detail[0]?.msg) {
            detail = body.detail[0].msg;
          }
        } catch {
          // Ignore JSON parsing failure for non-JSON error responses
        }
        throw new Error(detail);
      }

      if (response.status === 204) return null;
      return await response.json();
    } catch (err) {
      if (err instanceof TypeError) {
        setConnectionState(false);
      }
      throw err;
    }
  }

  async function loadTasks() {
    const params = new URLSearchParams();
    params.set("status", state.statusFilter);

    const scopeDate = getActiveScopeDate();
    if (scopeDate) {
      params.set("due_date", scopeDate);
    }
    if (state.priorityFilter) {
      params.set("priority", state.priorityFilter);
    }
    if (state.searchQuery.trim()) {
      params.set("q", state.searchQuery.trim());
    }

    state.isLoading = true;
    try {
      const data = await apiRequest(`${API_BASE}?${params.toString()}`);
      state.tasks = data.tasks;
      state.stats = data.stats;
      render();
    } catch (err) {
      elements.progressText.textContent = "Unable to load tasks";
      showToast(err.message || "Failed to load tasks.", true);
    } finally {
      state.isLoading = false;
    }
  }

  async function createTask(event) {
    event.preventDefault();
    const title = elements.taskInput.value.trim();
    if (!title) {
      showError("Please enter a task before adding.");
      elements.taskInput.focus();
      return;
    }

    showError("");
    elements.addBtn.disabled = true;

    const dueDate = elements.taskDueDate.value || getTodayISO();
    const payload = {
      title,
      priority: elements.taskPriority.value,
      category: elements.taskCategory.value,
      due_date: dueDate,
    };

    try {
      await apiRequest(API_BASE, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      elements.taskInput.value = "";
      elements.taskInput.focus();

      // Switch view if the task would be hidden under the current filter/scope
      if (state.statusFilter === "completed") {
        setStatusFilter("all", false);
      }
      if (state.scope === "today" && dueDate !== getTodayISO()) {
        setScope("all", null, false);
        showToast("Task added (switched to All Days).");
      } else if (state.scope === "date" && dueDate !== state.selectedDate) {
        setScope("date", dueDate, false);
        showToast(`Task added for ${formatDateLabel(dueDate)}.`);
      } else {
        showToast("Task added.");
      }

      await loadTasks();
    } catch (err) {
      showError(err.message || "Could not create task.");
    } finally {
      elements.addBtn.disabled = false;
    }
  }

  async function toggleTask(task) {
    try {
      await apiRequest(`${API_BASE}/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ completed: !task.completed }),
      });
      await loadTasks();
    } catch (err) {
      showToast(err.message || "Could not update task.", true);
    }
  }

  async function saveTaskEdit(taskId, updates) {
    try {
      await apiRequest(`${API_BASE}/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      state.editingId = null;
      showToast("Task updated.");
      await loadTasks();
    } catch (err) {
      showToast(err.message || "Could not save changes.", true);
    }
  }

  async function deleteTask(taskId) {
    try {
      await apiRequest(`${API_BASE}/${taskId}`, { method: "DELETE" });
      if (state.editingId === taskId) state.editingId = null;
      showToast("Task deleted.");
      await loadTasks();
    } catch (err) {
      showToast(err.message || "Could not delete task.", true);
    }
  }

  async function clearCompleted() {
    const scopeDate = getActiveScopeDate();
    const url = scopeDate
      ? `${API_BASE}/completed?due_date=${encodeURIComponent(scopeDate)}`
      : `${API_BASE}/completed`;

    try {
      const result = await apiRequest(url, { method: "DELETE" });
      if (result.deleted_count > 0) {
        showToast(`Cleared ${result.deleted_count} completed task${result.deleted_count === 1 ? "" : "s"}.`);
      }
      await loadTasks();
    } catch (err) {
      showToast(err.message || "Could not clear completed tasks.", true);
    }
  }

  function setStatusFilter(filter, shouldReload = true) {
    state.statusFilter = filter;
    elements.filterButtons.forEach((btn) => {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    if (shouldReload) loadTasks();
  }

  function setScope(scope, dateValue = null, shouldReload = true) {
    state.scope = scope;
    if (scope === "today") {
      state.selectedDate = getTodayISO();
      elements.filterDate.value = "";
      elements.taskDueDate.value = getTodayISO();
    } else if (scope === "all") {
      elements.filterDate.value = "";
    } else if (scope === "date" && dateValue) {
      state.selectedDate = dateValue;
      elements.filterDate.value = dateValue;
      elements.taskDueDate.value = dateValue;
    }

    elements.scopeButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.scope === scope);
    });
    elements.filterDate.classList.toggle("active", scope === "date");

    if (shouldReload) loadTasks();
  }

  function createSvg(width, height, strokeWidth, children) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(strokeWidth));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    children.forEach(([tag, attrs]) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      svg.appendChild(el);
    });
    return svg;
  }

  function updateSummary() {
    const { total, completed, active, percent_complete, overdue } = state.stats;

    elements.progressBadge.textContent = `${completed} / ${total}`;
    elements.progressFill.style.width = `${percent_complete}%`;
    elements.progressBarContainer.setAttribute("aria-valuenow", String(percent_complete));

    const scopeLabel =
      state.scope === "today"
        ? "today"
        : state.scope === "date"
          ? `on ${formatDateLabel(state.selectedDate)}`
          : "total";

    if (total === 0) {
      elements.progressText.textContent = `No tasks ${scopeLabel}`;
    } else if (completed === total) {
      elements.progressText.textContent = `All tasks completed ${scopeLabel}!`;
    } else {
      elements.progressText.textContent = `${percent_complete}% complete · ${active} remaining`;
    }

    if (overdue > 0) {
      elements.overduePill.hidden = false;
      elements.overduePill.textContent = `${overdue} overdue`;
    } else {
      elements.overduePill.hidden = true;
    }

    elements.countAll.textContent = String(total);
    elements.countActive.textContent = String(active);
    elements.countCompleted.textContent = String(completed);
    elements.clearCompletedBtn.hidden = completed === 0;
  }

  function updateEmptyState() {
    if (state.tasks.length > 0) {
      elements.emptyState.hidden = true;
      return;
    }

    elements.emptyState.hidden = false;
    if (state.searchQuery.trim() || state.priorityFilter) {
      elements.emptyTitle.textContent = "No matching tasks";
      elements.emptySubtitle.textContent = "Try clearing your search or priority filter.";
    } else if (state.stats.total === 0) {
      elements.emptyTitle.textContent = "Your list is clear";
      elements.emptySubtitle.textContent = "Add your first task above to get started.";
    } else if (state.statusFilter === "active") {
      elements.emptyTitle.textContent = "All caught up!";
      elements.emptySubtitle.textContent = "You have no active tasks remaining.";
    } else if (state.statusFilter === "completed") {
      elements.emptyTitle.textContent = "No completed tasks yet";
      elements.emptySubtitle.textContent = "Mark a task complete to see it here.";
    }
  }

  function createEditElement(task) {
    const form = document.createElement("form");
    form.className = "edit-form";

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.className = "edit-input";
    titleInput.value = task.title;
    titleInput.maxLength = 200;
    titleInput.required = true;
    titleInput.setAttribute("aria-label", "Edit task title");

    const controls = document.createElement("div");
    controls.className = "edit-controls";

    const prioritySelect = document.createElement("select");
    prioritySelect.setAttribute("aria-label", "Edit priority");
    ["low", "medium", "high"].forEach((level) => {
      const opt = document.createElement("option");
      opt.value = level;
      opt.textContent = level[0].toUpperCase() + level.slice(1);
      opt.selected = task.priority === level;
      prioritySelect.appendChild(opt);
    });

    const categorySelect = document.createElement("select");
    categorySelect.setAttribute("aria-label", "Edit category");
    const categories = ["General", "Work", "Personal", "Study", "Health", "Errands"];
    if (!categories.includes(task.category)) categories.unshift(task.category);
    categories.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      opt.selected = task.category === cat;
      categorySelect.appendChild(opt);
    });

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.value = task.due_date;
    dateInput.setAttribute("aria-label", "Edit due date");

    const btnRow = document.createElement("div");
    btnRow.className = "edit-btn-row";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn-sm";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => {
      state.editingId = null;
      render();
    });

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "btn-sm btn-sm-primary";
    saveBtn.textContent = "Save";

    btnRow.append(cancelBtn, saveBtn);
    controls.append(prioritySelect, categorySelect, dateInput, btnRow);
    form.append(titleInput, controls);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const trimmed = titleInput.value.trim();
      if (!trimmed) {
        titleInput.focus();
        return;
      }
      saveTaskEdit(task.id, {
        title: trimmed,
        priority: prioritySelect.value,
        category: categorySelect.value,
        due_date: dateInput.value || task.due_date,
      });
    });

    titleInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        state.editingId = null;
        render();
      }
    });

    requestAnimationFrame(() => {
      titleInput.focus();
      titleInput.select();
    });

    return form;
  }

  function createTaskElement(task) {
    const today = getTodayISO();
    const isOverdue = !task.completed && task.due_date < today;

    const li = document.createElement("li");
    li.className = "task-item";
    if (task.completed) li.classList.add("completed");
    if (isOverdue) li.classList.add("overdue");

    if (state.editingId === task.id) {
      li.appendChild(createEditElement(task));
      return li;
    }

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "task-toggle";
    toggleBtn.setAttribute("aria-pressed", String(task.completed));
    toggleBtn.setAttribute(
      "aria-label",
      task.completed ? `Mark "${task.title}" as active` : `Mark "${task.title}" as completed`
    );
    toggleBtn.appendChild(createSvg(14, 14, 3, [["polyline", { points: "20 6 9 17 4 12" }]]));
    toggleBtn.addEventListener("click", () => toggleTask(task));

    const content = document.createElement("div");
    content.className = "task-content";

    const textSpan = document.createElement("span");
    textSpan.className = "task-text";
    textSpan.textContent = task.title;
    textSpan.title = "Double-click to edit";
    textSpan.addEventListener("dblclick", () => {
      state.editingId = task.id;
      render();
    });
    content.appendChild(textSpan);

    const badges = document.createElement("div");
    badges.className = "task-badges";

    const priorityBadge = document.createElement("span");
    priorityBadge.className = `badge badge-priority-${task.priority}`;
    priorityBadge.textContent = task.priority[0].toUpperCase() + task.priority.slice(1);
    badges.appendChild(priorityBadge);

    const catBadge = document.createElement("span");
    catBadge.className = "badge badge-category";
    catBadge.textContent = task.category;
    badges.appendChild(catBadge);

    const dueBadge = document.createElement("span");
    dueBadge.className = isOverdue ? "badge badge-due is-overdue" : "badge badge-due";
    dueBadge.textContent = isOverdue
      ? `Overdue · ${formatDateLabel(task.due_date)}`
      : formatDateLabel(task.due_date);
    badges.appendChild(dueBadge);

    const createdTime = formatTime(task.created_at);
    if (createdTime) {
      const timeSpan = document.createElement("span");
      timeSpan.className = "task-time";
      timeSpan.textContent = `Added ${createdTime}`;
      badges.appendChild(timeSpan);
    }

    content.appendChild(badges);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "icon-btn edit-btn";
    editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
    editBtn.appendChild(
      createSvg(16, 16, 2, [
        ["path", { d: "M12 20h9" }],
        ["path", { d: "M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" }],
      ])
    );
    editBtn.addEventListener("click", () => {
      state.editingId = task.id;
      render();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "icon-btn delete-btn";
    deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
    deleteBtn.appendChild(
      createSvg(16, 16, 2, [
        ["polyline", { points: "3 6 5 6 21 6" }],
        ["path", { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" }],
        ["path", { d: "M10 11v6" }],
        ["path", { d: "M14 11v6" }],
        ["path", { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" }],
      ])
    );
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    actions.append(editBtn, deleteBtn);
    li.append(toggleBtn, content, actions);
    return li;
  }

  function render() {
    updateSummary();
    const fragment = document.createDocumentFragment();
    state.tasks.forEach((task) => {
      fragment.appendChild(createTaskElement(task));
    });
    elements.taskList.replaceChildren(fragment);
    updateEmptyState();
  }

  function init() {
    elements.currentDate.textContent = formatToday();
    elements.taskDueDate.value = getTodayISO();

    elements.taskForm.addEventListener("submit", createTask);
    elements.taskInput.addEventListener("input", () => {
      if (elements.inputError.textContent) showError("");
    });

    elements.scopeButtons.forEach((btn) => {
      btn.addEventListener("click", () => setScope(btn.dataset.scope || "today"));
    });

    elements.filterDate.addEventListener("change", () => {
      if (elements.filterDate.value) {
        setScope("date", elements.filterDate.value);
      } else {
        setScope("all");
      }
    });

    elements.searchInput.addEventListener("input", () => {
      if (searchDebounce) clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.searchQuery = elements.searchInput.value;
        loadTasks();
      }, 220);
    });

    elements.filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => setStatusFilter(btn.dataset.filter || "all"));
    });

    elements.filterPriority.addEventListener("change", () => {
      state.priorityFilter = elements.filterPriority.value;
      loadTasks();
    });

    elements.clearCompletedBtn.addEventListener("click", clearCompleted);

    loadTasks();
  }

  init();
})();
