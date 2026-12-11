import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import ReactMarkdown from "react-markdown";
import { jsPDF } from "jspdf";

const API = import.meta.env.VITE_API_URL || "http://localhost:3001";
const api = axios.create({ baseURL: `${API}/api` });
const blankNote = { title: "", content: "", tags: "", colour: "cream", pinned: false };
const colours = ["cream", "pink", "blue", "green", "purple", "yellow"];

function saveTextFile(filename, text, type = "text/markdown") {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function makeMarkdown(notes) {
  return notes.map((note) =>
    `# ${note.title}\n\n${note.content || ""}\n\nTags: ${(note.tags || []).join(", ")}\n\n---`
  ).join("\n\n");
}

function exportPdf(notes, filename = "notenest-notes.pdf") {
  const doc = new jsPDF();
  let y = 18;
  doc.setFontSize(18);
  doc.text("NoteNest", 14, y);
  y += 12;
  notes.forEach((note, index) => {
    if (y > 255) { doc.addPage(); y = 18; }
    doc.setFontSize(14);
    const titleLines = doc.splitTextToSize(note.title || "Untitled", 180);
    doc.text(titleLines, 14, y);
    y += titleLines.length * 7 + 2;
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(note.content || "", 180);
    lines.forEach((line) => {
      if (y > 280) { doc.addPage(); y = 18; }
      doc.text(line, 14, y);
      y += 5;
    });
    doc.setFontSize(9);
    const tags = `Tags: ${(note.tags || []).join(", ")}`;
    doc.text(doc.splitTextToSize(tags, 180), 14, y);
    y += 12;
    if (index < notes.length - 1) y += 3;
  });
  doc.save(filename);
}

export default function App() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState("All notes");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankNote);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const response = await api.get("/notes");
      setNotes(response.data.data || []);
      setError("");
    } catch {
      setError("Cannot connect to NoteNest. Check that the backend and MongoDB are running.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
    const socket = io(API);
    socket.on("notes:changed", loadNotes);
    return () => socket.disconnect();
  }, [loadNotes]);

  const allTags = useMemo(
    () => [...new Set(notes.flatMap((note) => note.tags || []))].sort(),
    [notes]
  );

  const filteredNotes = useMemo(() => {
    const query = search.toLowerCase().trim();
    return notes.filter((note) => {
      const matchesSearch = !query ||
        note.title.toLowerCase().includes(query) ||
        (note.content || "").toLowerCase().includes(query) ||
        (note.tags || []).some((tag) => tag.toLowerCase().includes(query));
      const matchesTag = activeTag === "All notes" || (note.tags || []).includes(activeTag);
      return matchesSearch && matchesTag;
    }).sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
      new Date(b.updatedAt) - new Date(a.updatedAt));
  }, [notes, search, activeTag]);

  function openNewNote() {
    setEditingId(null);
    setForm(blankNote);
    setPreview(false);
    setModalOpen(true);
  }

  function openEditNote(note) {
    setEditingId(note._id);
    setForm({
      title: note.title,
      content: note.content || "",
      tags: (note.tags || []).join(", "),
      colour: note.colour || "cream",
      pinned: Boolean(note.pinned)
    });
    setPreview(false);
    setModalOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    const payload = {
      ...form,
      title: form.title.trim(),
      tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean)
    };
    try {
      if (editingId) await api.put(`/notes/${editingId}`, payload);
      else await api.post("/notes", payload);
      setModalOpen(false);
      setForm(blankNote);
      setEditingId(null);
      await loadNotes();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the note.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote(note) {
    if (!window.confirm(`Delete "${note.title}"?`)) return;
    try {
      await api.delete(`/notes/${note._id}`);
      await loadNotes();
    } catch {
      setError("Could not delete this note.");
    }
  }

  async function togglePin(note) {
    try {
      await api.put(`/notes/${note._id}`, { pinned: !note.pinned });
      await loadNotes();
    } catch {
      setError("Could not update the pinned status.");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#"><span className="brand-mark">N</span><span>NoteNest</span></a>
        <button className="new-note side-new" onClick={openNewNote}>＋ New note</button>
        <div className="side-label">WORKSPACE</div>
        <button className={`side-link ${activeTag === "All notes" ? "selected" : ""}`} onClick={() => setActiveTag("All notes")}>
          <span>▤</span> All notes <span className="side-count">{notes.length}</span>
        </button>
        <div className="side-label tags-heading">YOUR TAGS</div>
        <div className="tag-list">
          {allTags.length ? allTags.map((tag) => (
            <button key={tag} className={`side-link tag-link ${activeTag === tag ? "selected" : ""}`} onClick={() => setActiveTag(tag)}>
              <span className="tag-dot">#</span>{tag}
            </button>
          )) : <p className="empty-tags">Tags you add will appear here.</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="avatar">NN</div>
          <div><strong>My workspace</strong><small>Your personal notes</small></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>{activeTag}</strong></div>
          <div className="top-actions">
            <button className="text-button" onClick={() => exportPdf(filteredNotes)}>↓ Export PDF</button>
            <button className="text-button" onClick={() => saveTextFile("notenest-notes.md", makeMarkdown(filteredNotes))}>↓ Export .md</button>
            <button className="new-note top-new" onClick={openNewNote}>＋ Create note</button>
          </div>
        </header>

        <section className="content-wrap">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">YOUR PERSONAL SPACE</p>
              <h1>Good ideas live here<span>.</span></h1>
              <p className="subtitle">Capture your thoughts, keep them organised, and let creativity flow.</p>
            </div>
            <div className="note-illustration" aria-hidden="true"><span>✦</span><i>✎</i></div>
          </div>

          {error && <div className="error-banner">{error}<button onClick={() => setError("")}>×</button></div>}

          <div className="section-toolbar">
            <div><h2>{activeTag === "All notes" ? "All notes" : `# ${activeTag}`}</h2><span className="note-total">{filteredNotes.length} {filteredNotes.length === 1 ? "note" : "notes"}</span></div>
            <div className="search-box"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your notes..." aria-label="Search notes" /></div>
          </div>

          {loading ? <div className="empty-state">Loading your notes…</div> :
            filteredNotes.length ? (
              <div className="notes-grid">
                {filteredNotes.map((note) => (
                  <article className={`note-card ${note.colour || "cream"}`} key={note._id}>
                    <div className="card-top">
                      <div className="card-tags">{(note.tags || []).slice(0, 3).map((tag) => <span key={tag}>#{tag}</span>)}</div>
                      <button className={`pin-button ${note.pinned ? "is-pinned" : ""}`} title={note.pinned ? "Unpin note" : "Pin note"} onClick={() => togglePin(note)}>⌑</button>
                    </div>
                    <button className="note-main" onClick={() => openEditNote(note)}>
                      <h3>{note.title}</h3>
                      <div className="note-excerpt"><ReactMarkdown>{note.content || "No content yet. Click to add your thoughts."}</ReactMarkdown></div>
                    </button>
                    <div className="card-footer">
                      <span>{new Date(note.updatedAt || note.createdAt).toLocaleDateString()}</span>
                      <div><button title="Edit note" onClick={() => openEditNote(note)}>✎</button><button title="Delete note" onClick={() => deleteNote(note)}>⌫</button></div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">✎</div>
                <h3>{search || activeTag !== "All notes" ? "No notes found" : "Your nest is ready"}</h3>
                <p>{search || activeTag !== "All notes" ? "Try another search or tag." : "Create your first note and make this space yours."}</p>
                {!search && activeTag === "All notes" && <button className="new-note" onClick={openNewNote}>＋ Create your first note</button>}
              </div>
            )}
        </section>
        <footer className="footer-note">Made for thoughts big and small <span>✦</span></footer>
      </main>

      {modalOpen && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <form className="note-modal" onSubmit={handleSubmit}>
            <div className="modal-header"><div><p className="eyebrow">{editingId ? "EDIT YOUR THOUGHT" : "A FRESH PAGE"}</p><h2>{editingId ? "Edit note" : "Create a note"}</h2></div><button type="button" className="close-button" onClick={() => setModalOpen(false)}>×</button></div>
            <label className="field-label">Title<input autoFocus maxLength="120" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Give your note a title..." required /></label>
            <div className="editor-label-row"><label className="field-label">Your note</label><div className="mode-switch"><button type="button" className={!preview ? "active" : ""} onClick={() => setPreview(false)}>Edit</button><button type="button" className={preview ? "active" : ""} onClick={() => setPreview(true)}>Preview</button></div></div>
            {preview ? <div className="markdown-preview"><ReactMarkdown>{form.content || "*Nothing to preview yet.*"}</ReactMarkdown></div> :
              <textarea className="content-input" rows="8" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder={"Write something wonderful...\n\nMarkdown supported: # Heading, **bold**, - list item"} />}
            <label className="field-label">Tags <span className="field-hint">Separate tags with commas</span><input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="ideas, work, personal" /></label>
            <div className="modal-options"><div><span className="field-label">Card colour</span><div className="colour-options">{colours.map((colour) => <button type="button" key={colour} aria-label={`${colour} colour`} title={colour} className={`colour-choice ${colour} ${form.colour === colour ? "chosen" : ""}`} onClick={() => setForm({ ...form, colour })} />)}</div></div><label className="pin-check"><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} /> Pin to top</label></div>
            <div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setModalOpen(false)}>Cancel</button><button className="new-note save-button" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Create note"}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
