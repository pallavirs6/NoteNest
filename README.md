# NoteNest — AI-assisted pair programming project

A full-stack note-taking app based on the supplied lab brief.

## Features
- Create, read, edit and delete notes
- Search notes by title/content and filter by tags
- Pin important notes to the top
- Choose a note-card colour
- Markdown edit/preview (raw HTML is not enabled)
- Export one note or all notes as PDF; export all notes as Markdown
- Live updates across browser tabs using Socket.IO

## Requirements
- Node.js 18 or newer
- MongoDB Atlas account (or local MongoDB)

## 1. Configure MongoDB
Create a MongoDB database and copy its connection string. In `backend`, copy `.env.example` to `.env` and set `MONGO_URI`.

Example:
`MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/notenest?retryWrites=true&w=majority`

Replace the placeholders with your own values. Do not share or commit your `.env` file.

## 2. Start the backend
Open a terminal in `NoteNest/backend`:

```bash
npm install
npm run dev
```

The API runs at `http://localhost:3001`.

## 3. Start the frontend
Open a second terminal in `NoteNest/frontend`:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## 4. Test live sync
Open the app in two browser tabs. Create, edit, pin or delete a note in one tab. The other tab should update automatically.

## API endpoints
- `GET /api/notes` — list notes
- `POST /api/notes` — create a note
- `PUT /api/notes/:id` — update a note
- `DELETE /api/notes/:id` — delete a note
- `GET /health` — backend health

## Pair-programming roles from the lab
- Prompter: describes the feature and records prompts.
- Reviewer: reads the generated code, runs it, and tests unusual inputs.
- AI: drafts code, but the humans decide whether it is correct.

## Notes
- The app requires MongoDB to be configured and running.
- PDF export is generated in the browser.
- Markdown is rendered without allowing embedded raw HTML.
