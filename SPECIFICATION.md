# Antigravity To-Do - Technical Specification 📑

This document details the software architecture, data structures, and implementation specifications for the Antigravity To-Do application.

---

## 1. System Architecture

The application is structured as a client-side Single-Page Application (SPA) leveraging standard ES Modules (`type="module"`), ensuring high runtime modularity without requiring pre-compilers or build step pipelines.

### Modular Architecture Flow
```mermaid
graph TD
    A[index.html] -->|Loads| B[js/app.js]
    B -->|Imports| C[js/store.js]
    B -->|Imports| D[js/views.js]
    C -->|Reads/Writes| E[Browser localStorage]
    D -->|Builds Dynamic DOM| A
```

- **`index.html`**: Entry point containing global viewport containers, filters bar, and `<dialog>` form templates.
- **`store.js`**: Core data-access layer containing task schema models, event dispatchers, and `localStorage` JSON read/writes.
- **`views.js`**: Pure functional rendering module. Receives filtered task states and outputs DOM elements with interactive callback bindings.
- **`app.js`**: Global SPA Controller. Manages routing tabs, filters, sorting priorities, theme switches, and binds CRUD actions.

---

## 2. Core Data Model & Storage

### 2.1 Task Object Schema
Each task is represented as a Javascript object with the following properties:

| Field | Type | Required | Default | Description |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `string` | Yes | - | Random generated alphanumeric UUID prefix |
| `title` | `string` | Yes | - | Primary label |
| `description` | `string` | No | `""` | Additional details text |
| `importance` | `'Low' \| 'Normal' \| 'Medium' \| 'High'` | Yes | `'Normal'` | Quadrant mapping filter flag |
| `urgency` | `'Low' \| 'Normal' \| 'Medium' \| 'High'` | Yes | `'Normal'` | Quadrant mapping filter flag |
| `dueDate` | `string` | No | `""` | Format: `YYYY-MM-DD` |
| `status` | `'To Do' \| 'Doing' \| 'Done'` | Yes | `'To Do'` | Current Kanban Column status |
| `customTag` | `string` | No | `""` | User-defined custom tag input |
| `createdAt` | `number` | Yes | - | Timestamp representation |

### 2.2 Storage System
All actions (Addition, Modification, Deletion) commit to browser `localStorage` under the key `todo_app_tasks`. When the storage is initialized for the first time, `store.js` injects four informative sample tasks.

---

## 3. Implementation of Views

### 3.1 List View (Sortable Table)
- Renders tabular rows representing each task.
- Clicking on a header column (Title, Due Date, Importance, Urgency, Status) triggers sorting.
- Sorting is mapped dynamically. Alphabetical sorting is used for strings, date parsing for dates.
- For semantic properties (Status, Importance, Urgency), values are mapped to integer weights prior to sorting:
  ```javascript
  const weights = {
    importance: { 'High': 4, 'Medium': 3, 'Normal': 2, 'Low': 1 },
    urgency: { 'High': 4, 'Medium': 3, 'Normal': 2, 'Low': 1 },
    status: { 'To Do': 1, 'Doing': 2, 'Done': 3 }
  };
  ```

### 3.2 Kanban Board View (Drag-and-Drop)
- The Kanban columns are dynamically generated according to the chosen group category (`status`, `importance`, `urgency`, or `customTag`).
- Drag-and-drop actions bind using the native **HTML5 Drag-and-Drop API**:
  - Task cards utilize `draggable="true"` and register `dragstart` and `dragend` events.
  - Columns listen to `dragover`, `dragleave`, and `drop`.
  - When dropped, the `dataTransfer` reads the task ID, determines the target lane value, and calls the Store controller to update the specific attribute. The board re-renders smoothly showing the task in its new lane.

### 3.3 Calendar View (Monthly Grid)
- Generates a classic monthly grid layout using a custom CSS Grid (7 columns).
- Prev and Next month navigation computes date margins using Javascript `Date()` constructors.
- Supports "Quick Add" pre-population: clicking on any calendar box captures its date index `YYYY-MM-DD`, updates the state, and opens the Dialog Form with the Due Date pre-loaded.

### 3.4 Eisenhower Matrix View (2x2 Priority Grid)
- Dynamically segments tasks based on their importance and urgency properties:
  - **Important & Urgent (Q1)**: Importance is High/Medium AND Urgency is High/Medium.
  - **Important & Not Urgent (Q2)**: Importance is High/Medium AND Urgency is Normal/Low.
  - **Not Important & Urgent (Q3)**: Importance is Normal/Low AND Urgency is High/Medium.
  - **Not Important & Not Urgent (Q4)**: Importance is Normal/Low AND Urgency is Normal/Low.
- Each quadrant renders cards showing action badges, due dates, and quick checkboxes.

---

## 4. UI Styles & Designing System

### 4.1 Theme Token Engine
Themes leverage CSS variables inside `[data-theme="light"]` and `[data-theme="dark"]`. The application switches themes dynamically by altering the DOM element root attribute `document.documentElement.setAttribute('data-theme', theme)`.

### 4.2 Glassmorphism Details
Frosted panels (`.table-card`, `.kanban-column`, `.matrix-quadrant`, `.calendar-grid-card`) feature premium visual styling:
- **`backdrop-filter: blur(12px)`** to diffuse backgrounds smoothly.
- **`border: 1px solid rgba(255, 255, 255, 0.4)`** (semi-transparent) for a sleek bordered outline.
- Semi-transparent background fills: `rgba(255, 255, 255, 0.65)` in light mode and `rgba(15, 22, 38, 0.7)` in dark mode.

### 4.3 Native Dialog Transitions
To animate the native `<dialog>` as it transitions into/out of the browser's "top layer", we implement the modern CSS guidelines:
- **`transition-behavior: allow-discrete`** to allow transitions on non-animatable values like `display` and `overlay`.
- **`@starting-style`** rule to specify initial scaling and opacity values for entrance states.
- Transition bindings applied to BOTH the dialog shell and the `::backdrop` backdrop overlay:
  ```css
  dialog {
    opacity: 0;
    transform: scale(0.95) translateY(12px);
    transition-property: opacity, transform, display, overlay;
    transition-duration: 0.3s;
    transition-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1);
    transition-behavior: allow-discrete;
  }
  dialog[open] {
    opacity: 1;
    transform: scale(1) translateY(0);
    @starting-style {
      opacity: 0;
      transform: scale(0.95) translateY(12px);
    }
  }
  ```
