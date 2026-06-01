# Antigravity To-Do 🚀

A highly responsive, elegant, and feature-rich single-page (SPA) To-Do application built using vanilla HTML5, CSS3 (with dynamic HSL variables and CSS variables), and vanilla JavaScript. 

The application utilizes browser `localStorage` for serverless data persistence, meaning your tasks are fully saved even after closing or refreshing the tab. No server, node backend, or external databases are required!

---

## ✨ Features

- **Core Views Menu:**
  - **List View:** A clean sortable table view of all tasks. Sort columns instantly (Due Date, Importance, Urgency, Status, Title).
  - **Kanban Board:** A drag-and-drop workflow board. You can toggle groupings column by column: group by **Status**, **Importance**, **Urgency**, or **Custom Tag**!
  - **Calendar View:** A full monthly calendar grid displaying tasks inside day cards based on due dates. Supports navigating months (Prev/Next) and quick adding a task by clicking any day box.
  - **Eisenhower Matrix View:** A 2x2 grid grouping your tasks dynamically based on their Importance and Urgency flags (Urgent & Important, Strategic Scheduling, low-priority speed runs, and items to eliminate).
- **Comprehensive Task Data Model:**
  - Title, Description, Importance (Low, Normal, Medium, High), Urgency (Low, Normal, Medium, High), Due Date picker, Status (To Do, Doing, Done), Custom Tags.
- **Modern & Premium UX/UI Design:**
  - Sleek **Light and Dark mode** themes with seamless transition animations.
  - Modern Frosted-glass (Glassmorphic) layout elements.
  - Fully responsive grid layout optimized for mobile screens (e.g. mobile column side-scrolling for Kanban, tables adapt dynamically).
  - High-fidelity native HTML `<dialog>` modals with starting-style entry/exit fade-and-scale animations.

---

## 🛠️ Folder Structure

```text
ToDoApp/
├── index.html          # Main skeleton structure and modal markup
├── css/
│   └── styles.css      # Core styles, Light/Dark variables, Glassmorphism, animations
├── js/
│   ├── store.js        # LocalStorage persistence layer & initial sample tasks
│   ├── views.js        # Presentation renders for Table, Kanban lanes, Calendar, Eisenhower
│   └── app.js          # Main controller: routing, theme switches, modal actions, filters
├── README.md           # Instructions & GitHub Pages deployment guide
└── SPECIFICATION.md    # Technical architectural notes
```

---

## 🚀 How to Run Locally

Since this app is built purely on Vanilla JS modules (`type="module"`), modern browsers restrict local file execution (`file://`) due to CORS security policies. You should run it via a simple local development server.

### Option 1: VS Code Live Server (Easiest)
1. Open the `ToDoApp` directory in VS Code.
2. Click **Go Live** at the bottom-right corner, or right-click `index.html` and select **Open with Live Server**.

### Option 2: Node.js (http-server / npx)
If you have Node.js installed, open your terminal inside the `ToDoApp` directory and run:
```bash
npx http-server .
```
Then navigate to `http://localhost:8080` in your web browser.

### Option 3: Python local server
If you have Python installed, open your terminal inside the `ToDoApp` directory and run:
```bash
# Python 3
python -m http.server 8000
```
Then open `http://localhost:8000` in your web browser.

---

## 🌐 How to Deploy to GitHub Pages (Free Hosting)

Since "Antigravity To-Do" is a 100% static application, it can be hosted instantly on **GitHub Pages** for free.

### Step 1: Create a Git Repository
If you haven't initialized Git inside your project, execute these commands in your project root:
```bash
git init
git add .
git commit -m "Initial commit: Elegant Single Page To-Do application"
```

### Step 2: Push to GitHub
1. Go to [GitHub](https://github.com) and create a new **public** repository named `todo-app`.
2. Link your local project to the GitHub repository and push your commits:
```bash
# Replace with your actual GitHub URL
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/todo-app.git
git branch -M main
git push -u origin main
```

### Step 3: Enable GitHub Pages
1. Go to your repository on GitHub.
2. Navigate to **Settings** > **Pages** (in the left-hand sidebar).
3. Under **Build and deployment** > **Branch**:
   - Select **`main`** branch.
   - Choose **`/ (root)`** directory.
4. Click **Save**.
5. Wait 1-2 minutes. GitHub will display a notification saying: *“Your site is live at `https://YOUR_GITHUB_USERNAME.github.io/todo-app/`”*.

---

## 🎨 Theme & Accessibility
- Change theme by clicking the sun/moon button in the top-right corner. Theme preference persists across site reloads.
- Reduced motion: The app strictly respects browser accessibility preferences. Slide-and-scale animations are replaced with simple, low-energy fades if `prefers-reduced-motion: reduce` is enabled.
