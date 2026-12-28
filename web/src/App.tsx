import { useEffect, useRef, useState } from "react";

type Note = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  customTitle: boolean;
  deletedAt?: string | null;
};

const DB_NAME = "voicenote-db";
const STORE = "notes";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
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

async function deleteFromDB(id: string) {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function isEmptyDraft(note: Note) {
  return !note.content.trim() && (!note.customTitle || !note.title.trim());
}

function isExpired(note: Note, now = Date.now()) {
  return !!note.deletedAt &&
    now - new Date(note.deletedAt).getTime() >= TRASH_RETENTION_MS;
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
  const [view, setView] = useState<"notes" | "trash">("notes");
  const recognition = useRef<any>(null);
  const recordingRef = useRef(false);
  const activeIdRef = useRef<string | null>(null);
  const restartTimer = useRef<number | null>(null);

  const activeNote = notes.find(note => note.id === activeId) ?? null;

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    getAllNotes()
      .then(async loaded => {
        const expired = loaded.filter(isExpired);
        await Promise.all(expired.map(note => deleteFromDB(note.id)));
        setNotes(loaded.filter(note => !isExpired(note)));
      })
      .catch(() => setMessage("Could not load saved notes."));
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    setSpeechSupported(!!SpeechRecognition);
  }, []);

  // A blank draft is never written to IndexedDB. Saving starts only after
  // the user has entered a title or added written/dictated content.
  useEffect(() => {
    if (!activeNote || activeNote.deletedAt) return;
    const hasUserContent = activeNote.content.trim().length > 0 ||
      (activeNote.customTitle && activeNote.title.trim().length > 0);
    if (!hasUserContent) return;

    const timer = window.setTimeout(() => {
      saveToDB(activeNote).catch(() => setMessage("Unable to save this note."));
    }, 400);

    return () => window.clearTimeout(timer);
  }, [activeNote?.id, activeNote?.title, activeNote?.content, activeNote?.customTitle, activeNote?.updatedAt]);

  function stopRecording() {
    recordingRef.current = false;
    if (restartTimer.current !== null) {
      window.clearTimeout(restartTimer.current);
      restartTimer.current = null;
    }
    try {
      recognition.current?.stop();
    } catch {
      // The recognition service may already have stopped.
    }
    setRecording(false);
    setInterim("");
  }

  function updateActive(patch: Partial<Note>) {
    if (!activeIdRef.current) return;
    const now = new Date().toISOString();
    setNotes(current => current.map(note => {
      if (note.id !== activeIdRef.current) return note;
      const updated = { ...note, ...patch, updatedAt: now };
      if (patch.content !== undefined && !updated.customTitle) {
        updated.title = patch.content.trim() ? makeTitle(patch.content) : "New note";
      }
      return updated;
    }));
  }

  function discardEmptyDraft() {
    const currentId = activeIdRef.current;
    if (!currentId) return;
    const current = notes.find(note => note.id === currentId);
    if (current && isEmptyDraft(current)) {
      setNotes(items => items.filter(note => note.id !== currentId));
      deleteFromDB(currentId).catch(() => setMessage("Could not discard the empty note."));
    }
  }

  function createNote() {
    stopRecording();
    discardEmptyDraft();
    setView("notes");
    const now = new Date().toISOString();
    const note: Note = {
      id: crypto.randomUUID(),
      title: "New note",
      content: "",
      createdAt: now,
      updatedAt: now,
      customTitle: false
    };
    setNotes(current => [note, ...current]);
    setActiveId(note.id);
    activeIdRef.current = note.id;
    setMessage("");
  }

  function openNote(note: Note) {
    stopRecording();
    discardEmptyDraft();
    setView("notes");
    setActiveId(note.id);
    activeIdRef.current = note.id;
    setMessage("");
  }

  function goHome() {
    stopRecording();
    discardEmptyDraft();
    setView("notes");
    setActiveId(null);
    activeIdRef.current = null;
    setMessage("");
  }

  async function moveToTrash(note: Note) {
    stopRecording();

    // Empty, never-saved drafts are discarded rather than added to Trash.
    if (isEmptyDraft(note)) {
      setNotes(current => current.filter(item => item.id !== note.id));
      setActiveId(null);
      activeIdRef.current = null;
      setView("notes");
      return;
    }

    // Persist first so a failed write never makes the note disappear from the UI.
    const trashed: Note = {
      ...note,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await saveToDB(trashed);
      setNotes(current => current.map(item => item.id === note.id ? trashed : item));
      setActiveId(null);
      activeIdRef.current = null;
      setView("trash");
      setMessage("");
    } catch {
      setMessage("Could not move the note to Trash. Your note has been kept.");
    }
  }

  async function restoreNote(note: Note) {
    const restored = { ...note, deletedAt: null, updatedAt: new Date().toISOString() };
    setNotes(current => current.map(item => item.id === note.id ? restored : item));
    try {
      await saveToDB(restored);
    } catch {
      setMessage("Could not restore the note.");
    }
  }

  async function permanentlyDelete(note: Note) {
    if (!window.confirm("Permanently delete this note? This cannot be undone.")) return;
    try {
      await deleteFromDB(note.id);
      setNotes(current => current.filter(item => item.id !== note.id));
    } catch {
      setMessage("Could not permanently delete the note.");
    }
  }

  async function openTrash() {
    stopRecording();
    discardEmptyDraft();
    setActiveId(null);
    activeIdRef.current = null;
    setView("trash");
    setSearch("");
    setMessage("");
    const expired = notes.filter(isExpired);
    if (expired.length) {
      try {
        await Promise.all(expired.map(note => deleteFromDB(note.id)));
        setNotes(current => current.filter(note => !isExpired(note)));
      } catch {
        setMessage("Some expired notes could not be permanently deleted.");
      }
    }
  }

  function startRecognitionSession(SpeechRecognition: any) {
    // Create a fresh recognition session after Android Chrome ends one.
    // Reusing the same engine can replay its previous final results.
    const engine = new SpeechRecognition();
    recognition.current = engine;
    engine.lang = "en-NG";
    engine.continuous = true;
    engine.interimResults = true;

    engine.onresult = (event: any) => {
      let finalText = "";
      let interimText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0].transcript;
        if (event.results[index].isFinal) finalText += transcript;
        else interimText += transcript;
      }
      setInterim(interimText);
      if (finalText.trim()) {
        const noteId = activeIdRef.current;
        const now = new Date().toISOString();
        setNotes(current => current.map(note => {
          if (note.id !== noteId) return note;
          const separator = note.content.trim() ? " " : "";
          const content = note.content + separator + finalText.trim();
          return {
            ...note,
            content,
            title: note.customTitle ? note.title : makeTitle(content),
            updatedAt: now
          };
        }));
      }
    };

    engine.onerror = (event: any) => {
      if (event.error !== "no-speech" && event.error !== "aborted") {
        setMessage("Recording stopped: " + event.error);
      }
      if (event.error !== "no-speech") {
        recordingRef.current = false;
        setRecording(false);
      }
    };

    engine.onend = () => {
      if (recordingRef.current) {
        restartTimer.current = window.setTimeout(() => {
          if (recordingRef.current) startRecognitionSession(SpeechRecognition);
        }, 250);
      } else {
        setRecording(false);
      }
    };

    try {
      engine.start();
    } catch {
      recordingRef.current = false;
      setRecording(false);
      setMessage("Could not start recording. Please try again.");
    }
  }

  function startRecording() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage("Speech recognition isn't available in this browser. Try Chrome.");
      return;
    }
    if (recordingRef.current) return;
    if (!activeIdRef.current) createNote();

    recordingRef.current = true;
    setRecording(true);
    setMessage("");
    startRecognitionSession(SpeechRecognition);
  }

  const activeNotes = notes.filter(note => !note.deletedAt);
  const trashedNotes = notes.filter(note => !!note.deletedAt);
  const visibleNotes = activeNotes.filter(note =>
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
            <span className="note-count">{activeNotes.length}</span>
          </div>
          <label className="search-box">
            <span className="search-icon">⌕</span>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search notes" aria-label="Search notes" />
            <span className="search-shortcut">/</span>
          </label>
          <button className={`workspace-nav-item ${view === "notes" ? "active" : ""}`} onClick={() => { setView("notes"); setSearch(""); }}>
            <span>▤</span> All notes <span className="nav-count">{activeNotes.length}</span>
          </button>
          <button className={`workspace-nav-item ${view === "trash" ? "active" : ""}`} onClick={openTrash}>
            <span>▱</span> Trash <span className="nav-count">{trashedNotes.length}</span>
          </button>
          <div className="notes-heading">{view === "trash" ? "TRASH" : "ALL NOTES"}</div>
          <div className="sidebar-notes">
            {view === "trash" ? (
              <p className="sidebar-empty">Manage deleted notes in the main panel.</p>
            ) : visibleNotes.length === 0 ? (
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
          <div className="topbar-left">
            <button className="home-button" onClick={goHome} aria-label="Go to home">
              <span aria-hidden="true">⌂</span> Home
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-divider">/</span>
              <strong>{activeNote ? "Note" : "Overview"}</strong>
            </div>
          </div>
          <div className="local-status"><span className="status-dot" /> Stored on this device</div>
        </header>

        {view === "trash" ? (
          <section className="trash-view">
            <div className="trash-heading">
              <div>
                <p className="eyebrow">YOUR WORKSPACE</p>
                <h1>Trash</h1>
                <p>Notes are permanently deleted 30 days after they're moved here.</p>
              </div>
            </div>
            {trashedNotes.length === 0 ? (
              <div className="trash-empty"><span>▱</span><strong>Trash is empty</strong><p>Notes you delete will appear here for 30 days.</p></div>
            ) : (
              <div className="trash-list">
                {trashedNotes.map(note => (
                  <article className="trash-note" key={note.id}>
                    <div className="trash-note-copy">
                      <strong>{note.title || "New note"}</strong>
                      <p>{note.content.trim() || "No content"}</p>
                      <small>Deleted {dateLabel(note.deletedAt!)} · Automatically deleted after 30 days</small>
                    </div>
                    <div className="trash-actions">
                      <button onClick={() => restoreNote(note)}>Restore</button>
                      <button className="permanent-delete" onClick={() => permanentlyDelete(note)}>Delete permanently</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : activeNote ? (
          <section className="editor-view">
            <div className="editor-toolbar">
              <div>
                <p className="eyebrow">YOUR NOTE</p>
                <span className="note-date">Last activity {dateLabel(activeNote.updatedAt)}</span>
              </div>
              <button className="move-to-trash" onClick={() => moveToTrash(activeNote)} aria-label="Move note to Trash">Move to Trash</button>
            </div>

            <div className="writing-surface">
              <input
                className="title-input"
                value={activeNote.title}
                onChange={event => updateActive({ title: event.target.value, customTitle: true })}
                placeholder="Untitled note"
                aria-label="Note title"
              />
              <div className="writing-divider" />
              <textarea
                className="note-content"
                value={activeNote.content}
                onChange={event => updateActive({ content: event.target.value })}
                placeholder="Your thoughts go here. Start writing, or use the microphone to dictate..."
                aria-label="Note content"
              />
              {interim && (
                <div className="live-transcript"><span className="live-dot" />{interim}</div>
              )}
              {message && <p className="notice">{message}</p>}
              {!speechSupported && <p className="notice">Speech recognition isn't available in this browser. Try Chrome.</p>}
              <footer className="editor-footer">
                <div className="editor-footer-status">
                  <span>{recording ? <><span className="listening-dot" /> Listening now</> : "Changes save automatically"}</span>
                  <span>{activeNote.content.trim() ? activeNote.content.trim().split(/\s+/).length : 0} words</span>
                </div>
              </footer>
            </div>
            <div className="editor-recording-bar">
              <button className={`record-button ${recording ? "is-recording" : ""}`} onClick={recording ? stopRecording : startRecording} disabled={!speechSupported && !recording}>
                <span className="record-dot" />
                {recording ? "Stop recording" : "Start recording"}
              </button>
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
