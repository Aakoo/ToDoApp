import { Store } from './store.js';
import { Views } from './views.js';

// --- Application Core State ---
const state = {
  activeView: 'list',
  searchQuery: '',
  statusFilter: 'all',
  tagFilter: 'all',
  sortKey: 'position', // Default sorting is manual custom position order
  sortOrder: 'asc',
  kanbanGroupBy: 'status',
  calendarYear: new Date().getFullYear(),
  calendarMonth: new Date().getMonth(),
  quickAddDate: null // Temporarily holds date when quick-adding from Calendar
};

// --- Priority Weights for Sorting ---
const weights = {
  importance: { 'High': 4, 'Medium': 3, 'Normal': 2, 'Low': 1 },
  urgency: { 'High': 4, 'Medium': 3, 'Normal': 2, 'Low': 1 },
  status: { 'To Do': 1, 'Doing': 2, 'Done': 3 }
};

// --- DOM References ---
const DOM = {
  themeBtn: document.getElementById('theme-toggle-btn'),
  sunIcon: document.getElementById('sun-icon'),
  moonIcon: document.getElementById('moon-icon'),
  
  newTaskBtn: document.getElementById('new-task-btn'),
  
  navBtns: document.querySelectorAll('.nav-menu .nav-btn'),
  searchInput: document.getElementById('search-input'),
  statusFilter: document.getElementById('status-filter'),
  tagFilter: document.getElementById('tag-filter'),
  sortFilter: document.getElementById('sort-filter'),
  
  viewContainers: {
    list: document.getElementById('list-view-container'),
    kanban: document.getElementById('kanban-view-container'),
    calendar: document.getElementById('calendar-view-container'),
    eisenhower: document.getElementById('eisenhower-view-container')
  },
  
  dialog: document.getElementById('task-dialog'),
  dialogTitle: document.getElementById('dialog-title'),
  form: document.getElementById('task-form'),
  formFields: {
    id: document.getElementById('task-id'),
    title: document.getElementById('task-title-input'),
    description: document.getElementById('task-desc-input'),
    importance: document.getElementById('task-importance-input'),
    urgency: document.getElementById('task-urgency-input'),
    dueDate: document.getElementById('task-date-input'),
    customTag: document.getElementById('task-tag-input'),
    status: document.getElementById('task-status-input')
  },
  cancelBtn: document.getElementById('cancel-task-btn'),
  closeDialogBtn: document.getElementById('close-dialog-btn')
};

// --- Theme Controller ---
function initTheme() {
  const savedTheme = localStorage.getItem('todo_app_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme);
  
  DOM.themeBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('todo_app_theme', newTheme);
    updateThemeIcons(newTheme);
  });
}

function updateThemeIcons(theme) {
  if (theme === 'dark') {
    DOM.sunIcon.style.display = 'none';
    DOM.moonIcon.style.display = 'block';
  } else {
    DOM.sunIcon.style.display = 'block';
    DOM.moonIcon.style.display = 'none';
  }
}

// --- Dynamic Tag Dropdown Filter ---
function populateTagFilter() {
  const uniqueTags = Store.getUniqueTags();
  const currentSelected = DOM.tagFilter.value;
  
  // Maintain the header option
  let html = `<option value="all">All Tags</option>`;
  uniqueTags.forEach(tag => {
    html += `<option value="${tag}" ${tag === currentSelected ? 'selected' : ''}>${tag}</option>`;
  });
  
  DOM.tagFilter.innerHTML = html;
}

// --- Data Filter and Sort Engine ---
function getFilteredAndSortedTasks() {
  let tasks = Store.getTasks();

  // 1. Apply Status Filter
  if (state.statusFilter !== 'all') {
    tasks = tasks.filter(t => t.status === state.statusFilter);
  }

  // 2. Apply Custom Tag Filter
  if (state.tagFilter !== 'all') {
    tasks = tasks.filter(t => t.customTag === state.tagFilter);
  }

  // 3. Apply Search query
  if (state.searchQuery) {
    const query = state.searchQuery.toLowerCase();
    tasks = tasks.filter(t => 
      t.title.toLowerCase().includes(query) || 
      t.description.toLowerCase().includes(query)
    );
  }

  // 4. Apply Sorting logic
  tasks.sort((a, b) => {
    let fieldA = a[state.sortKey] || '';
    let fieldB = b[state.sortKey] || '';

    // Handle priority mapping for non-alphabetic sorting
    if (state.sortKey === 'importance' || state.sortKey === 'urgency' || state.sortKey === 'status') {
      fieldA = weights[state.sortKey][fieldA] || 0;
      fieldB = weights[state.sortKey][fieldB] || 0;
    }

    // Sort order logic
    if (fieldA < fieldB) return state.sortOrder === 'asc' ? -1 : 1;
    if (fieldA > fieldB) return state.sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  return tasks;
}

// --- Render Engine ---
function renderActiveView() {
  const tasks = getFilteredAndSortedTasks();
  
  // Deactivate all view panels
  Object.values(DOM.viewContainers).forEach(el => el.classList.remove('active'));
  
  // Activate selected view panel
  const activeContainer = DOM.viewContainers[state.activeView];
  activeContainer.classList.add('active');

  // Populate navigation tags dropdown dynamically
  populateTagFilter();

  // Keep the Sort dropdown value synced
  if (DOM.sortFilter) {
    DOM.sortFilter.value = state.sortKey;
  }

  // Update dynamic workspace task counter
  const allTasksCount = Store.getTasks().length;
  const countEl = document.getElementById('total-tasks-count');
  if (countEl) {
    countEl.textContent = allTasksCount;
  }

  // Render view-specific content
  if (state.activeView === 'list') {
    Views.renderList(
      activeContainer, 
      tasks, 
      state.sortKey, 
      state.sortOrder, 
      {
        onToggleStatus: (id, newStatus) => {
          Store.updateTask(id, { status: newStatus });
          renderActiveView();
        },
        onEdit: (id) => openTaskDialog(id),
        onDelete: (id) => deleteTask(id),
        onUpdateTaskField: (id, updateData) => {
          Store.updateTask(id, updateData);
          renderActiveView();
        },
        onReorder: (draggedId, targetId) => {
          Store.reorderTasks(draggedId, targetId);
          renderActiveView();
        },
        onSort: (field) => {
          if (state.sortKey === field) {
            state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
          } else {
            state.sortKey = field;
            state.sortOrder = 'asc';
          }
          renderActiveView();
        }
      }
    );
    
    // Wire Quick-Add button in empty list state
    const emptyAddBtn = activeContainer.querySelector('#empty-state-add-btn');
    if (emptyAddBtn) {
      emptyAddBtn.addEventListener('click', () => openTaskDialog());
    }

  } else if (state.activeView === 'kanban') {
    Views.renderKanban(
      activeContainer, 
      tasks, 
      state.kanbanGroupBy, 
      {
        onGroupByChange: (newGroupBy) => {
          state.kanbanGroupBy = newGroupBy;
          renderActiveView();
        },
        onEdit: (id) => openTaskDialog(id),
        onDelete: (id) => deleteTask(id),
        onUpdateTaskField: (id, updateData) => {
          Store.updateTask(id, updateData);
          renderActiveView();
        },
        onReorder: (draggedId, targetId, groupUpdate) => {
          Store.reorderTasks(draggedId, targetId, groupUpdate);
          renderActiveView();
        }
      }
    );

  } else if (state.activeView === 'calendar') {
    Views.renderCalendar(
      activeContainer, 
      tasks, 
      state.calendarYear, 
      state.calendarMonth, 
      {
        onMonthChange: (direction) => {
          let newMonth = state.calendarMonth + direction;
          let newYear = state.calendarYear;
          if (newMonth < 0) {
            newMonth = 11;
            newYear -= 1;
          } else if (newMonth > 11) {
            newMonth = 0;
            newYear += 1;
          }
          state.calendarMonth = newMonth;
          state.calendarYear = newYear;
          renderActiveView();
        },
        onGoToday: () => {
          state.calendarYear = new Date().getFullYear();
          state.calendarMonth = new Date().getMonth();
          renderActiveView();
        },
        onEdit: (id) => openTaskDialog(id),
        onQuickAdd: (dateStr) => {
          state.quickAddDate = dateStr;
          openTaskDialog();
        },
        onUpdateTaskField: (id, updateData) => {
          Store.updateTask(id, updateData);
          renderActiveView();
        }
      }
    );

  } else if (state.activeView === 'eisenhower') {
    Views.renderEisenhower(
      activeContainer, 
      tasks, 
      {
        onToggleStatus: (id, newStatus) => {
          Store.updateTask(id, { status: newStatus });
          renderActiveView();
        },
        onEdit: (id) => openTaskDialog(id),
        onDelete: (id) => deleteTask(id),
        onUpdateTaskField: (id, updateData) => {
          Store.updateTask(id, updateData);
          renderActiveView();
        },
        onReorder: (draggedId, targetId, groupUpdate) => {
          Store.reorderTasks(draggedId, targetId, groupUpdate);
          renderActiveView();
        }
      }
    );
  }
}

// --- Task Dialog Controls (Modal CRUD) ---
function openTaskDialog(taskId = null) {
  if (taskId) {
    const tasks = Store.getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    
    // Set field values
    DOM.dialogTitle.textContent = 'Edit Task';
    DOM.formFields.id.value = task.id;
    DOM.formFields.title.value = task.title;
    DOM.formFields.description.value = task.description || '';
    DOM.formFields.importance.value = task.importance;
    DOM.formFields.urgency.value = task.urgency;
    DOM.formFields.dueDate.value = task.dueDate || '';
    DOM.formFields.customTag.value = task.customTag || '';
    DOM.formFields.status.value = task.status;
  } else {
    // Reset inputs for New Task
    DOM.dialogTitle.textContent = 'New Task';
    DOM.form.reset();
    DOM.formFields.id.value = '';
    
    // If opened from a calendar quick add, preload date
    if (state.quickAddDate) {
      DOM.formFields.dueDate.value = state.quickAddDate;
      state.quickAddDate = null; // Consume date
    }
  }
  
  DOM.dialog.showModal();
}

function closeTaskDialog() {
  DOM.dialog.close();
  DOM.form.reset();
}

function deleteTask(id) {
  if (confirm('Are you sure you want to delete this task? This action is permanent.')) {
    Store.deleteTask(id);
    renderActiveView();
  }
}

// --- Navigation Controller ---
function initNavigation() {
  DOM.navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      DOM.navBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeView = btn.dataset.view;
      renderActiveView();
    });
  });
}

// --- Global Search & Filters Observers ---
function initFilters() {
  DOM.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    renderActiveView();
  });

  DOM.statusFilter.addEventListener('change', (e) => {
    state.statusFilter = e.target.value;
    renderActiveView();
  });

  DOM.tagFilter.addEventListener('change', (e) => {
    state.tagFilter = e.target.value;
    renderActiveView();
  });

  DOM.sortFilter.addEventListener('change', (e) => {
    const val = e.target.value;
    state.sortKey = val;
    if (val === 'importance' || val === 'urgency') {
      state.sortOrder = 'desc';
    } else {
      state.sortOrder = 'asc';
    }
    renderActiveView();
  });
}

// --- Form Submit Orchestration ---
function initForm() {
  DOM.form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const taskId = DOM.formFields.id.value;
    const taskData = {
      title: DOM.formFields.title.value,
      description: DOM.formFields.description.value,
      importance: DOM.formFields.importance.value,
      urgency: DOM.formFields.urgency.value,
      dueDate: DOM.formFields.dueDate.value,
      customTag: DOM.formFields.customTag.value,
      status: DOM.formFields.status.value
    };

    if (taskId) {
      Store.updateTask(taskId, taskData);
    } else {
      Store.addTask(taskData);
    }

    closeTaskDialog();
    renderActiveView();
  });

  DOM.cancelBtn.addEventListener('click', closeTaskDialog);
  DOM.closeDialogBtn.addEventListener('click', closeTaskDialog);
  
  // Close dialog when clicking outside (on backdrop overlay)
  DOM.dialog.addEventListener('click', (e) => {
    const rect = DOM.dialog.getBoundingClientRect();
    const isInDialog = (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    );
    if (!isInDialog) {
      closeTaskDialog();
    }
  });
}

// --- Boot Application ---
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initNavigation();
  initFilters();
  initForm();
  
  DOM.newTaskBtn.addEventListener('click', () => openTaskDialog());
  
  // Perform first-pass rendering
  renderActiveView();
});
