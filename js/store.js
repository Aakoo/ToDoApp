/**
 * Store - LocalStorage Data Access Layer
 * Handles saving, retrieving, and manipulating tasks with persistence.
 */

const STORAGE_KEY = 'todo_app_tasks';

const DEFAULT_TASKS = [
  {
    id: 'sample-task-1',
    title: 'Welcome to Antigravity To-Do! 🚀',
    description: 'This is a feature-rich, high-performance, single-page To-Do application. Double click or click edit on this task to explore its properties!',
    importance: 'High',
    urgency: 'High',
    dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    status: 'Doing',
    customTag: 'Welcome',
    createdAt: Date.now() - 3600000,
    position: 0
  },
  {
    id: 'sample-task-2',
    title: 'Try the Kanban View Groupings 📋',
    description: 'Switch to the Kanban Board view and use the toggle dropdown at the top to group columns by Status, Importance, Urgency, or Custom Tags!',
    importance: 'Medium',
    urgency: 'High',
    dueDate: new Date(Date.now() + 172800000).toISOString().split('T')[0], // In 2 days
    status: 'To Do',
    customTag: 'Guide',
    createdAt: Date.now() - 7200000,
    position: 1
  },
  {
    id: 'sample-task-3',
    title: 'Explore the Eisenhower Matrix View ⚖️',
    description: 'This view automatically maps your tasks into four quadrants based on their Importance and Urgency flags. High/Medium Importance translates to "Important", and High/Medium Urgency translates to "Urgent".',
    importance: 'High',
    urgency: 'Normal',
    dueDate: new Date().toISOString().split('T')[0], // Today
    status: 'To Do',
    customTag: 'Guide',
    createdAt: Date.now() - 10800000,
    position: 2
  },
  {
    id: 'sample-task-4',
    title: 'Completed Task Example Checkoff ✅',
    description: 'This task is done. Notice the elegant strikethrough styling and muted layout, which keeps your dashboard visually decluttered.',
    importance: 'Low',
    urgency: 'Low',
    dueDate: new Date(Date.now() - 86400000).toISOString().split('T')[0], // Yesterday
    status: 'Done',
    customTag: 'Archive',
    createdAt: Date.now() - 86400000,
    position: 3
  }
];

export const Store = {
  /**
   * Retrieves all tasks from local storage or loads default sample tasks if empty.
   * @returns {Array} Array of tasks
   */
  getTasks() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) {
        this.saveTasks(DEFAULT_TASKS);
        return DEFAULT_TASKS;
      }
      const parsed = JSON.parse(data);
      let needsSave = false;
      parsed.forEach((t, i) => {
        if (t.position === undefined) {
          t.position = i;
          needsSave = true;
        }
      });
      if (needsSave) {
        this.saveTasks(parsed);
      }
      return parsed;
    } catch (e) {
      console.error('Failed to parse tasks from localStorage', e);
      return DEFAULT_TASKS;
    }
  },

  /**
   * Saves task array to local storage.
   * @param {Array} tasks - Tasks to save
   */
  saveTasks(tasks) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      // Dispatch an event so other views can re-render if necessary
      window.dispatchEvent(new CustomEvent('tasks-updated', { detail: tasks }));
    } catch (e) {
      console.error('Failed to save tasks to localStorage', e);
    }
  },

  /**
   * Adds a new task to store
   * @param {Object} taskData - The task metadata
   * @returns {Object} The created task
   */
  addTask(taskData) {
    const tasks = this.getTasks();
    const newTask = {
      id: 'task_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now(),
      title: taskData.title || 'Untitled Task',
      description: taskData.description || '',
      importance: taskData.importance || 'Normal',
      urgency: taskData.urgency || 'Normal',
      dueDate: taskData.dueDate || '',
      status: taskData.status || 'To Do',
      customTag: (taskData.customTag || '').trim() || '',
      createdAt: Date.now(),
      position: tasks.length
    };
    tasks.push(newTask);
    this.saveTasks(tasks);
    return newTask;
  },

  /**
   * Updates an existing task
   * @param {string} id - Task identifier
   * @param {Object} updatedFields - Fields to update
   * @returns {Object|null} The updated task or null if not found
   */
  updateTask(id, updatedFields) {
    const tasks = this.getTasks();
    const index = tasks.findIndex(t => t.id === id);
    if (index === -1) return null;

    // Clean customTag if present
    if (updatedFields.customTag !== undefined) {
      updatedFields.customTag = (updatedFields.customTag || '').trim();
    }

    const updatedTask = {
      ...tasks[index],
      ...updatedFields
    };

    tasks[index] = updatedTask;
    this.saveTasks(tasks);
    return updatedTask;
  },

  /**
   * Reorders tasks manually based on drag-and-drop
   * @param {string} draggedId - Dragged task ID
   * @param {string|null} targetId - Target task ID (null means push to end)
   * @param {Object|null} groupUpdate - Optional field updates (e.g. status/priority)
   */
  reorderTasks(draggedId, targetId, groupUpdate = null) {
    const tasks = this.getTasks();
    
    // Find index of the dragged task
    const draggedIndex = tasks.findIndex(t => t.id === draggedId);
    if (draggedIndex === -1) return;
    
    // Extract task and apply modifications (e.g. lane changed)
    let draggedTask = { ...tasks[draggedIndex] };
    if (groupUpdate) {
      draggedTask = { ...draggedTask, ...groupUpdate };
    }
    
    // Remove from array
    tasks.splice(draggedIndex, 1);
    
    // Insert relative to target index
    if (targetId) {
      const targetIndex = tasks.findIndex(t => t.id === targetId);
      if (targetIndex !== -1) {
        tasks.splice(targetIndex, 0, draggedTask);
      } else {
        tasks.push(draggedTask);
      }
    } else {
      tasks.push(draggedTask);
    }
    
    // Re-index all positions
    tasks.forEach((t, i) => {
      t.position = i;
    });
    
    this.saveTasks(tasks);
  },

  /**
   * Deletes a task by ID
   * @param {string} id - Task identifier
   * @returns {boolean} True if successfully deleted, false otherwise
   */
  deleteTask(id) {
    const tasks = this.getTasks();
    const filtered = tasks.filter(t => t.id !== id);
    if (filtered.length === tasks.length) return false;
    
    this.saveTasks(filtered);
    return true;
  },

  /**
   * Returns a unique list of all custom tags currently in use (sorted alphabetically)
   * @returns {Array<string>} Unique tags
   */
  getUniqueTags() {
    const tasks = this.getTasks();
    const tagsSet = new Set();
    tasks.forEach(t => {
      if (t.customTag) tagsSet.add(t.customTag);
    });
    return Array.from(tagsSet).sort();
  }
};
