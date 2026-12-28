import { useEffect, useRef, useState } from "react";

type Note = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  customTitle: boolean;
};

const DB_NAME = "voicenote-db";
const STORE = "notes";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllNotes(): Promise<Note[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result.sort(
      (a: Note, b: Note) => b.updatedAt.localeCompare(a.updatedAt)
    ));
    request.onerror = () => reject(request.error);
  });
}

async function saveToDB(note: Note) {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function makeTitle(content: string) {
  const words = content.trim().split(/\s+/).slice(0, 7);
  if (!words.length || !words[0]) return "New note";
  const title = words.join(" ");
  return title.length > 56 ? title.slice(0, 53) + "…" : title;
}

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString(undefined, {
    day: "numeric", month: "short", year: "numeric"
  });
}

function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [interim, setInterim] = useState("");
  const [recording, setRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const recognition = useRef<any>(null);
  const recordingRef = useRef(false);
  const activeIdRef = useRef<string | null>(null);
  const restartTimer = useRef<number | null>(null);

  const activeNote = notes.find(n => n.id === activeId) ?? null;

  useEffect(() => {
    getAllNotes().then(setNotes).catch(() => setMessage("Could not load saved notes."));
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    setSpeechSupported(!!SpeechRecognition);
  }, []);

  useEffect(() => {
    if (!activeNote) return;
    const timer = window.setTimeout(() => {
      const updated = {
        ...activeNote,
        updatedAt: new Date().toISOString(),
        title: activeNote.customTitle ? activeNote.title :
          (activeNote.content.trim() ? makeTitle(activeNote.content) : "New note")
      };
      saveToDB(updated).then(() => {
        setNotes(current => current.map(n => n.id === updated.id ? updated : n)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      }).catch(() => setMessage("Unable to save this note."));
    }, 400);
    const visibleNotes = notes.filter(note =>
    (note.title + " " + note.content).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={goHome} aria-label="Voicenote home">
          <span className="brand-mark"><span /></span>
          <span>voice<span className="brand-light">note</span></span>
        </button>

        <button className="new-note-button" onClick={createNote}>
          <span className="plus-icon">＋</span>
          <span>New note</span>
          <span className="shortcut">⌘ N</span>
        </button>

        <div className="sidebar-section">
          <div className="section-heading">
            <span>YOUR WORKSPACE</span>
            <span className="note-count">{notes.length}</span>
          </div>
          <label className="search-box">
            <span className="search-icon">⌕</span>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes" aria-label="Search notes" />
            <span className="search-shortcut">/</span>
          </label>
          <div className="notes-heading">ALL NOTES</div>
          <div className="sidebar-notes">
            {visibleNotes.length === 0 ? (
              <p className="sidebar-empty">{search ? "No notes match your search." : "Your notes will appear here."}</p>
            ) : visibleNotes.map(note => (
              <button key={note.id} className={`sidebar-note ${activeId === note.id ? "selected" : ""}`} onClick={() => openNote(note)}>
                <span className="sidebar-note-icon">▤</span>
                <span className="sidebar-note-copy">
                  <strong>{note.title || "New note"}</strong>
                  <small>{note.content.trim() ? note.content.trim().slice(0, 48) : "No content yet"}</small>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-bottom">
          <span className="privacy-icon">◈</span>
          <div><strong>Private by default</strong><small>Your notes stay on this device.</small></div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activeNote ? "Note" : "Overview"}</strong>
          </div>
          <div className="local-status"><span className="status-dot" /> Stored on this device</div>
        </header>

        {activeNote ? (
          <section className="editor-view">
            <div className="editor-toolbar">
              <div>
                <p className="eyebrow">YOUR NOTE</p>
                <span className="note-date">Last activity {dateLabel(activeNote.updatedAt)}</span>
              </div>
              <button className={`record-button ${recording ? "is-recording" : ""}`} onClick={recording ? stopRecording : startRecording}>
                <span className="record-dot" />
                {recording ? "Stop recording" : "Start recording"}
              </button>
            </div>

            <div className="writing-surface">
              <input
                className="title-input"
                value={activeNote.title}
                onChange={e => updateActive({ title: e.target.value, customTitle: true })}
                placeholder="Untitled note"
                aria-label="Note title"
              />
              <div className="writing-divider" />
              <textarea
                className="note-content"
                value={activeNote.content}
                onChange={e => updateActive({ content: e.target.value })}
                placeholder="Your thoughts go here. Start writing, or use the microphone to dictate..."
                aria-label="Note content"
              />
              {interim && (
                <div className="live-transcript"><span className="live-dot" />{interim}</div>
              )}
              {message && <p className="notice">{message}</p>}
              {!speechSupported && <p className="notice">Speech recognition isn't available in this browser. Try Chrome.</p>}
              <footer className="editor-footer">
                <span>{recording ? <><span className="listening-dot" /> Listening now</> : "All changes save automatically"}</span>
                <span>{activeNote.content.trim() ? activeNote.content.trim().split(/\s+/).length : 0} words</span>
              </footer>
            </div>
          </section>
        ) : (
          <section className="welcome-view">
            <div className="welcome-kicker"><span className="kicker-line" /> A CLEARER SPACE TO THINK</div>
            <h1>Make room for<br /><em>what matters.</em></h1>
            <p className="welcome-copy">Capture a thought before it slips away. Write it down or say it out loud — your notes are saved privately on this device.</p>
            <button className="welcome-cta" onClick={createNote}>Create a note <span>↗</span></button>
            <div className="welcome-art" aria-hidden="true">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-paper">
                <span className="paper-label">A THOUGHT, TO KEEP</span>
                <span className="paper-line line-long" />
                <span className="paper-line line-medium" />
                <span className="paper-line line-short" />
                <span className="paper-scribble">✳</span>
              </div>
              <span className="art-spark spark-one">✳</span>
              <span className="art-spark spark-two">·</span>
            </div>
            <div className="welcome-footnote"><span>01</span> YOUR IDEAS, IN YOUR WORDS <span className="footnote-rule" /> NO ACCOUNT. NO CLUTTER.</div>
          </section>
        )}
      </section>
    </main>
  );
}

export default App;
