/**
 * Views - Presentation Layer
 * Renders List, Kanban, Calendar, and Eisenhower views with inline-editing & drag-reordering.
 */

// Helper to format date nicely
function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// SVG Icons
const Icons = {
  calendar: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
  edit: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`,
  delete: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>`,
  plus: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`
};

export const Views = {
  /**
   * Universal Inline Editor Binder
   * Binds click handlers to '.click-to-edit' nodes to allow dynamic inline modifications.
   */
  bindInlineEditors(container, onUpdateTaskField) {
    if (!onUpdateTaskField) return;

    container.querySelectorAll('.click-to-edit').forEach(el => {
      el.addEventListener('click', (e) => {
        // Prevent multiple simultaneous editor nodes or bubble triggers
        if (el.classList.contains('is-editing') || e.target.closest('select') || e.target.closest('input')) return;
        e.stopPropagation();

        const field = el.dataset.field;
        const taskId = el.dataset.id;
        const currentVal = el.dataset.value || '';

        el.classList.add('is-editing');
        const displayNode = el.firstElementChild;
        displayNode.style.display = 'none';

        let editorNode;
        if (field === 'importance' || field === 'urgency') {
          editorNode = document.createElement('select');
          editorNode.className = 'inline-select';
          const opts = ['Low', 'Normal', 'Medium', 'High'];
          opts.forEach(o => {
            const opt = document.createElement('option');
            opt.value = o;
            opt.textContent = o;
            if (o === currentVal) opt.selected = true;
            editorNode.appendChild(opt);
          });
        } else if (field === 'status') {
          editorNode = document.createElement('select');
          editorNode.className = 'inline-select';
          const opts = ['To Do', 'Doing', 'Done'];
          opts.forEach(o => {
            const opt = document.createElement('option');
            opt.value = o;
            opt.textContent = o;
            if (o === currentVal) opt.selected = true;
            editorNode.appendChild(opt);
          });
        } else if (field === 'dueDate') {
          editorNode = document.createElement('input');
          editorNode.type = 'date';
          editorNode.className = 'inline-date-input';
          editorNode.value = currentVal;
        } else if (field === 'customTag') {
          editorNode = document.createElement('input');
          editorNode.type = 'text';
          editorNode.className = 'inline-text-input';
          editorNode.value = currentVal;
          editorNode.placeholder = 'Tag name...';
        }

        if (editorNode) {
          el.appendChild(editorNode);
          editorNode.focus();

          const saveAndClose = () => {
            let newVal = editorNode.value;
            if (field === 'customTag') {
              newVal = newVal.trim();
            }
            if (newVal !== currentVal) {
              onUpdateTaskField(taskId, { [field]: newVal });
            } else {
              el.classList.remove('is-editing');
              displayNode.style.display = '';
              editorNode.remove();
            }
          };

          if (editorNode.tagName === 'SELECT') {
            editorNode.addEventListener('change', saveAndClose);
            editorNode.addEventListener('blur', saveAndClose);
          } else {
            editorNode.addEventListener('blur', saveAndClose);
            editorNode.addEventListener('keydown', (evt) => {
              if (evt.key === 'Enter') {
                saveAndClose();
              } else if (evt.key === 'Escape') {
                el.classList.remove('is-editing');
                displayNode.style.display = '';
                editorNode.remove();
              }
            });
          }
        }
      });
    });
  },

  /**
   * 1. Renders the List View (interactive table + row reordering)
   */
  renderList(container, tasks, sortKey, sortOrder, callbacks) {
    if (tasks.length === 0) {
      container.innerHTML = this.getEmptyStateHTML();
      return;
    }

    const tableHTML = `
      <div class="table-card">
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th style="width: 40px;">Done</th>
                <th class="sortable ${sortKey === 'title' ? `sort-${sortOrder}` : ''}" data-sort="title">Task Title</th>
                <th class="sortable ${sortKey === 'dueDate' ? `sort-${sortOrder}` : ''}" data-sort="dueDate">Due Date</th>
                <th class="sortable ${sortKey === 'importance' ? `sort-${sortOrder}` : ''}" data-sort="importance">Importance</th>
                <th class="sortable ${sortKey === 'urgency' ? `sort-${sortOrder}` : ''}" data-sort="urgency">Urgency</th>
                <th class="sortable ${sortKey === 'status' ? `sort-${sortOrder}` : ''}" data-sort="status">Status</th>
                <th>Category</th>
                <th style="width: 100px; text-align: center;">Actions</th>
              </tr>
            </thead>
            <tbody id="list-drag-tbody">
              ${tasks.map(task => `
                <tr class="${task.status === 'Done' ? 'task-done-row' : ''}" draggable="true" data-id="${task.id}">
                  <td>
                    <input type="checkbox" class="todo-checkbox" ${task.status === 'Done' ? 'checked' : ''} data-action="toggle-status">
                  </td>
                  <td>
                    <div class="task-title-cell" title="${task.title}" style="cursor: move;">${task.title}</div>
                    ${task.description ? `<span class="task-desc-text" style="font-size: 0.8rem; color: var(--text-secondary); display: block; max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${task.description}</span>` : ''}
                  </td>
                  <td>
                    <div class="click-to-edit" data-field="dueDate" data-id="${task.id}" data-value="${task.dueDate}">
                      <div class="kanban-due-date" style="font-size: 0.85rem; cursor: pointer;">
                        ${task.dueDate ? `${Icons.calendar} ${formatDate(task.dueDate)}` : `<span style="color: var(--text-muted); font-size: 0.78rem;">${Icons.calendar} Set date</span>`}
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="click-to-edit" data-field="importance" data-id="${task.id}" data-value="${task.importance}">
                      <span class="badge badge-priority ${task.importance.toLowerCase()}" style="cursor: pointer;">${task.importance}</span>
                    </div>
                  </td>
                  <td>
                    <div class="click-to-edit" data-field="urgency" data-id="${task.id}" data-value="${task.urgency}">
                      <span class="badge badge-priority ${task.urgency.toLowerCase()}" style="cursor: pointer;">${task.urgency}</span>
                    </div>
                  </td>
                  <td>
                    <div class="click-to-edit" data-field="status" data-id="${task.id}" data-value="${task.status}">
                      <span class="badge badge-status ${task.status.toLowerCase().replace(' ', '')}" style="cursor: pointer;">${task.status}</span>
                    </div>
                  </td>
                  <td>
                    <div class="click-to-edit" data-field="customTag" data-id="${task.id}" data-value="${task.customTag}">
                      <span class="badge badge-tag" style="cursor: pointer;">${task.customTag || `<span style="color: var(--text-muted); font-style: italic;">+ Add Tag</span>`}</span>
                    </div>
                  </td>
                  <td>
                    <div class="action-btns" style="justify-content: center;">
                      <button class="btn-action" data-action="edit" title="Edit task">${Icons.edit}</button>
                      <button class="btn-action delete" data-action="delete" title="Delete task">${Icons.delete}</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = tableHTML;

    // Attach list click delegation
    const tbody = container.querySelector('#list-drag-tbody');
    tbody.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;

      const row = target.closest('tr');
      const taskId = row.dataset.id;
      const action = target.dataset.action;

      if (action === 'toggle-status') {
        const checked = e.target.checked;
        callbacks.onToggleStatus(taskId, checked ? 'Done' : 'To Do');
      } else if (action === 'edit') {
        callbacks.onEdit(taskId);
      } else if (action === 'delete') {
        callbacks.onDelete(taskId);
      }
    });

    // Attach sort header click event listeners
    const ths = container.querySelectorAll('th.sortable');
    ths.forEach(th => {
      th.addEventListener('click', () => {
        const sortField = th.dataset.sort;
        callbacks.onSort(sortField);
      });
    });

    // Attach Inline Editors
    this.bindInlineEditors(tbody, callbacks.onUpdateTaskField);

    // Row reordering drag and drop mechanics
    const rows = tbody.querySelectorAll('tr');
    rows.forEach(row => {
      row.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', row.dataset.id);
        row.classList.add('dragging');
      });

      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        rows.forEach(r => r.classList.remove('drag-row-over'));
      });

      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        const draggingRow = tbody.querySelector('.dragging');
        if (draggingRow !== row) {
          row.classList.add('drag-row-over');
        }
      });

      row.addEventListener('dragleave', () => {
        row.classList.remove('drag-row-over');
      });

      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('drag-row-over');
        const draggedId = e.dataTransfer.getData('text/plain');
        const targetId = row.dataset.id;

        if (draggedId && draggedId !== targetId) {
          callbacks.onReorder(draggedId, targetId);
        }
      });
    });
  },

  /**
   * 2. Renders the Kanban Board
   */
  renderKanban(container, tasks, groupBy, callbacks) {
    let columns = [];
    let getColumnValue = (task) => '';

    if (groupBy === 'status') {
      columns = ['To Do', 'Doing', 'Done'];
      getColumnValue = (task) => task.status;
    } else if (groupBy === 'importance') {
      columns = ['Low', 'Normal', 'Medium', 'High'];
      getColumnValue = (task) => task.importance;
    } else if (groupBy === 'urgency') {
      columns = ['Low', 'Normal', 'Medium', 'High'];
      getColumnValue = (task) => task.urgency;
    } else if (groupBy === 'customTag') {
      const tags = new Set();
      tasks.forEach(t => {
        if (t.customTag) tags.add(t.customTag);
      });
      columns = Array.from(tags).sort();
      columns.push('No Tag');
      getColumnValue = (task) => task.customTag || 'No Tag';
    }

    const boardHTML = `
      <div class="kanban-controls">
        <label for="kanban-group-by" style="font-size: 0.9rem; font-weight: 600;">Group columns by:</label>
        <select id="kanban-group-by" class="filter-select" style="padding: 0.4rem 2rem 0.4rem 0.75rem; font-size: 0.85rem;">
          <option value="status" ${groupBy === 'status' ? 'selected' : ''}>Status</option>
          <option value="importance" ${groupBy === 'importance' ? 'selected' : ''}>Importance</option>
          <option value="urgency" ${groupBy === 'urgency' ? 'selected' : ''}>Urgency</option>
          <option value="customTag" ${groupBy === 'customTag' ? 'selected' : ''}>Custom Tag</option>
        </select>
      </div>
      <div class="kanban-board">
        ${columns.map(col => {
          const colTasks = tasks.filter(t => getColumnValue(t) === col);
          return `
            <div class="kanban-column" data-column-value="${col}">
              <div class="kanban-column-header">
                <div class="kanban-column-title">
                  <span>${col}</span>
                  <span class="kanban-task-count">${colTasks.length}</span>
                </div>
              </div>
              <div class="kanban-tasks-list" data-column="${col}">
                ${colTasks.map(task => `
                  <div class="kanban-card ${task.status === 'Done' ? 'task-done-row' : ''}" draggable="true" data-id="${task.id}">
                    <div class="kanban-card-title">${task.title}</div>
                    ${task.description ? `<div class="kanban-card-desc">${task.description}</div>` : ''}
                    
                    <div class="kanban-card-meta">
                      <div class="kanban-card-badges">
                        <div class="click-to-edit" data-field="status" data-id="${task.id}" data-value="${task.status}">
                          <span class="badge badge-status ${task.status.toLowerCase().replace(' ', '')}" style="font-size: 0.65rem; cursor: pointer;">${task.status}</span>
                        </div>
                        <div class="click-to-edit" data-field="importance" data-id="${task.id}" data-value="${task.importance}">
                          <span class="badge badge-priority ${task.importance.toLowerCase()}" style="font-size: 0.65rem; cursor: pointer;">Imp: ${task.importance}</span>
                        </div>
                        <div class="click-to-edit" data-field="urgency" data-id="${task.id}" data-value="${task.urgency}">
                          <span class="badge badge-priority ${task.urgency.toLowerCase()}" style="font-size: 0.65rem; cursor: pointer;">Urg: ${task.urgency}</span>
                        </div>
                        <div class="click-to-edit" data-field="customTag" data-id="${task.id}" data-value="${task.customTag}">
                          <span class="badge badge-tag" style="font-size: 0.65rem; cursor: pointer;">${task.customTag || `<span style="color: var(--text-muted); font-style: italic;">+ Tag</span>`}</span>
                        </div>
                      </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.75rem; border-top: 1px dashed var(--border-color); padding-top: 0.5rem;">
                      <div class="click-to-edit" data-field="dueDate" data-id="${task.id}" data-value="${task.dueDate}">
                        <div class="kanban-due-date" style="cursor: pointer; font-size: 0.78rem;">
                          ${task.dueDate ? `${Icons.calendar} ${formatDate(task.dueDate)}` : `<span style="color: var(--text-muted); font-size: 0.72rem;">${Icons.calendar} Date</span>`}
                        </div>
                      </div>
                      <div class="kanban-card-actions">
                        <button class="btn-action" data-action="edit" style="width: 24px; height: 24px;" title="Edit Task">${Icons.edit}</button>
                        <button class="btn-action delete" data-action="delete" style="width: 24px; height: 24px;" title="Delete Task">${Icons.delete}</button>
                      </div>
                    </div>
                  </div>
                `).join('')}
                ${colTasks.length === 0 ? `<div class="kanban-empty-dropzone" style="text-align: center; color: var(--text-muted); font-size: 0.8rem; padding: 2rem 0; pointer-events: none;">Empty lane.</div>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.innerHTML = boardHTML;

    // Attach Group Switch change event
    const select = container.querySelector('#kanban-group-by');
    select.addEventListener('change', (e) => {
      callbacks.onGroupByChange(e.target.value);
    });

    // Attach Edit and Delete listeners
    const board = container.querySelector('.kanban-board');
    board.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const card = btn.closest('.kanban-card');
      const taskId = card.dataset.id;
      const action = btn.dataset.action;

      if (action === 'edit') {
        callbacks.onEdit(taskId);
      } else if (action === 'delete') {
        callbacks.onDelete(taskId);
      }
    });

    // Attach Inline Editors to Kanban Board cards
    this.bindInlineEditors(board, callbacks.onUpdateTaskField);

    // Cards vertical/horizontal Drag-and-drop Reordering Setup
    const cards = container.querySelectorAll('.kanban-card');
    const cols = container.querySelectorAll('.kanban-column');

    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.id);
        card.classList.add('dragging');
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        cards.forEach(c => c.classList.remove('drag-card-over'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        const dragging = board.querySelector('.dragging');
        if (dragging && dragging !== card) {
          card.classList.add('drag-card-over');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-card-over');
      });
    });

    cols.forEach(col => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });

      col.addEventListener('dragleave', () => {
        col.classList.remove('drag-over');
      });

      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        
        const draggedId = e.dataTransfer.getData('text/plain');
        if (!draggedId) return;

        const newColValue = col.dataset.columnValue;
        
        // Find if dropped specifically on top of another card inside this lane
        const targetCard = e.target.closest('.kanban-card');
        const targetId = targetCard ? targetCard.dataset.id : null;

        // Map column value back to fields
        let groupUpdate = {};
        if (groupBy === 'status') {
          groupUpdate = { status: newColValue };
        } else if (groupBy === 'importance') {
          groupUpdate = { importance: newColValue };
        } else if (groupBy === 'urgency') {
          groupUpdate = { urgency: newColValue };
        } else if (groupBy === 'customTag') {
          groupUpdate = { customTag: newColValue === 'No Tag' ? '' : newColValue };
        }

        if (draggedId !== targetId) {
          callbacks.onReorder(draggedId, targetId, groupUpdate);
        }
      });
    });
  },

  /**
   * 3. Renders the Monthly Calendar View
   */
  renderCalendar(container, tasks, year, month, callbacks) {
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const totalDaysPrev = new Date(year, month, 0).getDate();
    
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    let daysHTML = [];

    // Prepend previous month days
    for (let i = firstDayIndex; i > 0; i--) {
      const prevDate = totalDaysPrev - i + 1;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevYear = month === 0 ? year - 1 : year;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(prevDate).padStart(2, '0')}`;
      daysHTML.push({ day: prevDate, dateStr, isCurrentMonth: false });
    }

    // Current month days
    for (let i = 1; i <= totalDays; i++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      daysHTML.push({ day: i, dateStr, isCurrentMonth: true });
    }

    // Append next month days
    const remainingSlots = 42 - daysHTML.length;
    for (let i = 1; i <= remainingSlots; i++) {
      const nextMonth = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      daysHTML.push({ day: i, dateStr, isCurrentMonth: false });
    }

    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const calendarHTML = `
      <div class="calendar-header">
        <div class="calendar-month-title">${monthNames[month]} ${year}</div>
        <div class="calendar-nav-buttons">
          <button class="btn btn-secondary" id="calendar-prev-btn" style="padding: 0.4rem 0.8rem;">◀ Prev</button>
          <button class="btn btn-secondary" id="calendar-today-btn" style="padding: 0.4rem 0.8rem;">Today</button>
          <button class="btn btn-secondary" id="calendar-next-btn" style="padding: 0.4rem 0.8rem;">Next ▶</button>
        </div>
      </div>
      <div class="calendar-grid-card">
        <div class="calendar-weekdays">
          ${weekdays.map(d => `<div class="weekday">${d}</div>`).join('')}
        </div>
        <div class="calendar-days">
          ${daysHTML.map(({ day, dateStr, isCurrentMonth }) => {
            const dayTasks = tasks.filter(t => t.dueDate === dateStr);
            const isToday = dateStr === todayStr;

            return `
              <div class="calendar-day ${isCurrentMonth ? '' : 'other-month'} ${isToday ? 'today' : ''}" data-date="${dateStr}">
                <div class="calendar-day-number">${day}</div>
                <div class="calendar-day-tasks">
                  ${dayTasks.map(task => `
                    <div class="calendar-task-item ${task.status === 'Done' ? 'done' : task.importance.toLowerCase()}" 
                         data-id="${task.id}" 
                         title="${task.title} (${task.status})">
                      ${task.title}
                    </div>
                  `).join('')}
                </div>
                <div class="calendar-quick-add" data-action="quick-add" title="Quick Add Task">+</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.innerHTML = calendarHTML;

    // Attach listeners
    container.querySelector('#calendar-prev-btn').addEventListener('click', () => callbacks.onMonthChange(-1));
    container.querySelector('#calendar-next-btn').addEventListener('click', () => callbacks.onMonthChange(1));
    container.querySelector('#calendar-today-btn').addEventListener('click', () => callbacks.onGoToday());

    const daysContainer = container.querySelector('.calendar-days');
    daysContainer.addEventListener('click', (e) => {
      const quickAddBtn = e.target.closest('[data-action="quick-add"]');
      if (quickAddBtn) {
        const dayCell = quickAddBtn.closest('.calendar-day');
        callbacks.onQuickAdd(dayCell.dataset.date);
        return;
      }

      const taskItem = e.target.closest('.calendar-task-item');
      if (taskItem) {
        callbacks.onEdit(taskItem.dataset.id);
        return;
      }

      const cell = e.target.closest('.calendar-day');
      if (cell && !e.target.closest('.calendar-task-item')) {
        callbacks.onQuickAdd(cell.dataset.date);
      }
    });

    // Support Drag and Drop of tasks to calendar cells to modify Due Date dynamically!
    // Set calendar task items draggable
    const taskElements = daysContainer.querySelectorAll('.calendar-task-item');
    taskElements.forEach(el => {
      el.setAttribute('draggable', 'true');
      el.addEventListener('dragstart', (evt) => {
        evt.dataTransfer.setData('text/plain', el.dataset.id);
        evt.stopPropagation();
      });
    });

    const cells = daysContainer.querySelectorAll('.calendar-day');
    cells.forEach(cell => {
      cell.addEventListener('dragover', (evt) => {
        evt.preventDefault();
        cell.classList.add('drag-over');
      });

      cell.addEventListener('dragleave', () => {
        cell.classList.remove('drag-over');
      });

      cell.addEventListener('drop', (evt) => {
        evt.preventDefault();
        cell.classList.remove('drag-over');
        
        const taskId = evt.dataTransfer.getData('text/plain');
        const targetDate = cell.dataset.date;

        if (taskId && targetDate) {
          callbacks.onUpdateTaskField(taskId, { dueDate: targetDate });
        }
      });
    });
  },

  /**
   * 4. Renders the Eisenhower Matrix View (with full drag-reordering & inline edits)
   */
  renderEisenhower(container, tasks, callbacks) {
    const isImportant = (task) => task.importance === 'High' || task.importance === 'Medium';
    const isUrgent = (task) => task.urgency === 'High' || task.urgency === 'Medium';

    const q1 = tasks.filter(t => isImportant(t) && isUrgent(t));
    const q2 = tasks.filter(t => isImportant(t) && !isUrgent(t));
    const q3 = tasks.filter(t => !isImportant(t) && isUrgent(t));
    const q4 = tasks.filter(t => !isImportant(t) && !isUrgent(t));

    const matrixHTML = `
      <div class="matrix-container">
        <!-- Quadrant 1 -->
        <div class="matrix-quadrant urgent-important" data-quadrant="1">
          <div class="matrix-header">
            <div class="matrix-icon">🔥</div>
            <div>
              <div class="matrix-title">Q1: Important & Urgent</div>
              <div class="matrix-subtitle">Do First. Highly critical deadlines.</div>
            </div>
          </div>
          <div class="matrix-tasks-list" data-quadrant="1">
            ${q1.map(task => this.getMatrixCardHTML(task)).join('')}
            ${q1.length === 0 ? this.getMatrixEmptyStateHTML() : ''}
          </div>
        </div>

        <!-- Quadrant 2 -->
        <div class="matrix-quadrant noturgent-important" data-quadrant="2">
          <div class="matrix-header">
            <div class="matrix-icon">🗓️</div>
            <div>
              <div class="matrix-title">Q2: Important & Not Urgent</div>
              <div class="matrix-subtitle">Schedule it. Strategic and value building.</div>
            </div>
          </div>
          <div class="matrix-tasks-list" data-quadrant="2">
            ${q2.map(task => this.getMatrixCardHTML(task)).join('')}
            ${q2.length === 0 ? this.getMatrixEmptyStateHTML() : ''}
          </div>
        </div>

        <!-- Quadrant 3 -->
        <div class="matrix-quadrant urgent-notimportant" data-quadrant="3">
          <div class="matrix-header">
            <div class="matrix-icon">⚡</div>
            <div>
              <div class="matrix-title">Q3: Urgent & Not Important</div>
              <div class="matrix-subtitle">Delegate or Speed Run. Low long-term impact.</div>
            </div>
          </div>
          <div class="matrix-tasks-list" data-quadrant="3">
            ${q3.map(task => this.getMatrixCardHTML(task)).join('')}
            ${q3.length === 0 ? this.getMatrixEmptyStateHTML() : ''}
          </div>
        </div>

        <!-- Quadrant 4 -->
        <div class="matrix-quadrant noturgent-notimportant" data-quadrant="4">
          <div class="matrix-header">
            <div class="matrix-icon">🗑️</div>
            <div>
              <div class="matrix-title">Q4: Not Important & Not Urgent</div>
              <div class="matrix-subtitle">Eliminate or Mute. Low value, time sinks.</div>
            </div>
          </div>
          <div class="matrix-tasks-list" data-quadrant="4">
            ${q4.map(task => this.getMatrixCardHTML(task)).join('')}
            ${q4.length === 0 ? this.getMatrixEmptyStateHTML() : ''}
          </div>
        </div>
      </div>
    `;

    container.innerHTML = matrixHTML;

    // Attach click events
    const matrix = container.querySelector('.matrix-container');
    matrix.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const card = btn.closest('.matrix-task-card');
      const taskId = card.dataset.id;
      const action = btn.dataset.action;

      if (action === 'toggle-status') {
        callbacks.onToggleStatus(taskId, e.target.checked ? 'Done' : 'To Do');
      } else if (action === 'edit') {
        callbacks.onEdit(taskId);
      } else if (action === 'delete') {
        callbacks.onDelete(taskId);
      }
    });

    // Attach inline editors
    this.bindInlineEditors(matrix, callbacks.onUpdateTaskField);

    // Matrix drag-to-reorder & quadrant drops setup
    const cards = container.querySelectorAll('.matrix-task-card');
    const quads = container.querySelectorAll('.matrix-quadrant');

    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.id);
        card.classList.add('dragging');
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        cards.forEach(c => c.classList.remove('drag-card-over'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        const dragging = matrix.querySelector('.dragging');
        if (dragging && dragging !== card) {
          card.classList.add('drag-card-over');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-card-over');
      });
    });

    quads.forEach(quad => {
      quad.addEventListener('dragover', (e) => {
        e.preventDefault();
        quad.classList.add('drag-over');
      });

      quad.addEventListener('dragleave', () => {
        quad.classList.remove('drag-over');
      });

      quad.addEventListener('drop', (e) => {
        e.preventDefault();
        quad.classList.remove('drag-over');

        const draggedId = e.dataTransfer.getData('text/plain');
        if (!draggedId) return;

        const qValue = quad.dataset.quadrant;
        
        // Find if dropped specifically on top of another card inside this quadrant
        const targetCard = e.target.closest('.matrix-task-card');
        const targetId = targetCard ? targetCard.dataset.id : null;

        // Map quadrant to importance and urgency updates
        let groupUpdate = {};
        if (qValue === '1') {
          groupUpdate = { importance: 'High', urgency: 'High' };
        } else if (qValue === '2') {
          groupUpdate = { importance: 'High', urgency: 'Low' };
        } else if (qValue === '3') {
          groupUpdate = { importance: 'Low', urgency: 'High' };
        } else if (qValue === '4') {
          groupUpdate = { importance: 'Low', urgency: 'Low' };
        }

        if (draggedId !== targetId) {
          callbacks.onReorder(draggedId, targetId, groupUpdate);
        }
      });
    });
  },

  /**
   * Helpers to get sub-HTML snippets
   */
  getEmptyStateHTML() {
    return `
      <div class="empty-state glass-panel">
        <div class="empty-state-icon">📝</div>
        <h3>No tasks found</h3>
        <p>There are no tasks that match your filter or search conditions. Let's create a new one!</p>
        <button class="btn btn-primary" id="empty-state-add-btn">Add Task</button>
      </div>
    `;
  },

  getMatrixCardHTML(task) {
    return `
      <div class="matrix-task-card ${task.status === 'Done' ? 'done' : ''}" draggable="true" data-id="${task.id}">
        <div class="matrix-task-left" style="cursor: move;">
          <input type="checkbox" class="todo-checkbox" ${task.status === 'Done' ? 'checked' : ''} data-action="toggle-status">
          <div class="matrix-task-title" title="${task.title}">${task.title}</div>
        </div>
        <div class="matrix-task-right">
          <div class="click-to-edit" data-field="dueDate" data-id="${task.id}" data-value="${task.dueDate}">
            <span style="font-size: 0.72rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.2rem; cursor: pointer;">
              ${task.dueDate ? `${Icons.calendar} ${formatDate(task.dueDate)}` : `<span style="color: var(--text-muted);">${Icons.calendar} Date</span>`}
            </span>
          </div>
          <div class="kanban-card-actions">
            <button class="btn-action" data-action="edit" style="width: 22px; height: 22px;" title="Edit Task">${Icons.edit}</button>
            <button class="btn-action delete" data-action="delete" style="width: 22px; height: 22px;" title="Delete Task">${Icons.delete}</button>
          </div>
        </div>
      </div>
    `;
  },

  getMatrixEmptyStateHTML() {
    return `<div class="kanban-empty-dropzone" style="text-align: center; color: var(--text-muted); font-size: 0.8rem; padding: 2rem 0; border: 1px dashed var(--border-color); border-radius: var(--radius-md);">No tasks in this quadrant</div>`;
  }
};
