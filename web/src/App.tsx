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
    return () => window.clearTimeout(timer);
  }, [activeNote?.content, activeNote?.title, activeNote?.customTitle]);

  function updateActive(changes: Partial<Note>) {
    if (!activeId) return;
    setNotes(current => current.map(n =>
      n.id === activeId ? { ...n, ...changes } : n
    ));
  }

  async function createNote() {
    stopRecording();
    const now = new Date().toISOString();
    const note: Note = {
      id: crypto.randomUUID(),
      title: "New note",
      content: "",
      createdAt: now,
      updatedAt: now,
      customTitle: false
    };
    await saveToDB(note);
    setNotes(current => [note, ...current]);
    setActiveId(note.id);
    activeIdRef.current = note.id;
    setMessage("");
  }

  function openNote(note: Note) {
    stopRecording();
    setActiveId(note.id);
    activeIdRef.current = note.id;
    setMessage("");
  }

  function startRecording() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage("Speech recognition is not supported by this browser.");
      return;
    }
    if (!activeId) return;

    setMessage("");
    recordingRef.current = true;
    setRecording(true);

    const startRecognition = () => {
      if (!recordingRef.current) return;

      const engine = new SpeechRecognition();
      recognition.current = engine;
      engine.lang = "en-NG";
      engine.continuous = true;
      engine.interimResults = true;

      engine.onresult = (event: any) => {
        let finalText = "";
        let temporaryText = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) finalText += result[0].transcript;
          else temporaryText += result[0].transcript;
        }

        if (finalText.trim()) {
          const id = activeIdRef.current;
          setNotes(current => current.map(note => {
            if (note.id !== id) return note;
            const separator = note.content.trim() ? " " : "";
            return {
              ...note,
              content: note.content + separator + finalText.trim(),
              updatedAt: new Date().toISOString()
            };
          }));
        }
        setInterim(temporaryText);
      };

      engine.onerror = (event: any) => {
        if (event.error !== "no-speech" && event.error !== "aborted") {
          setMessage("Transcription interrupted: " + event.error);
        }
      };

      engine.onend = () => {
        setInterim("");
        if (recordingRef.current) {
          restartTimer.current = window.setTimeout(startRecognition, 300);
        }
      };

      try {
        engine.start();
      } catch {
        if (recordingRef.current) {
          restartTimer.current = window.setTimeout(startRecognition, 500);
        }
      }
    };

    startRecognition();
  }

  function stopRecording() {
    recordingRef.current = false;
    setRecording(false);
    setInterim("");
    if (restartTimer.current) window.clearTimeout(restartTimer.current);
    if (recognition.current) {
      try { recognition.current.stop(); } catch {}
      recognition.current = null;
    }
  }

  useEffect(() => {
    return () => {
      recordingRef.current = false;
      if (restartTimer.current) window.clearTimeout(restartTimer.current);
      if (recognition.current) {
        try { recognition.current.stop(); } catch {}
      }
    };
  }, []);

  function goHome() {
    stopRecording();
    setActiveId(null);
  }

  return (
    <main className="app">
      <header className="topbar">
        <button className="brand" onClick={goHome}>voicenote<span>.</span></button>
        {activeNote && <button className="back-button" onClick={goHome}>All notes</button>}
      </header>

      {!activeNote ? (
        <section className="home">
          <div className="home-heading">
            <div>
              <p className="eyebrow">YOUR THOUGHTS, CAPTURED</p>
              <h1>Your notes</h1>
              <p className="subheading">A quiet place for everything on your mind.</p>
            </div>
            <button className="primary-button" onClick={createNote}>＋ New note</button>
          </div>

          {notes.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">✎</div>
              <h2>Nothing here yet.</h2>
              <p>Create a note and start capturing your thoughts.</p>
              <button className="primary-button" onClick={createNote}>Create your first note</button>
            </div>
          ) : (
            <div className="note-list">
              {notes.map(note => (
                <button className="note-card" key={note.id} onClick={() => openNote(note)}>
                  <div className="note-card-top">
                    <h2>{note.title || "New note"}</h2>
                    <span>{dateLabel(note.updatedAt)}</span>
                  </div>
                  <p>{note.content || "No content yet"}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="editor">
          <div className="editor-heading">
            <div className="editor-label">
              <p className="eyebrow">YOUR NOTE</p>
              <span>{dateLabel(activeNote.updatedAt)}</span>
            </div>
            <button
              className={`record-button ${recording ? "is-recording" : ""}`}
              onClick={recording ? stopRecording : startRecording}
            >
              <span className="record-dot" />
              {recording ? "Stop recording" : "Start recording"}
            </button>
          </div>

          <input
            className="title-input"
            value={activeNote.title}
            onChange={e => updateActive({ title: e.target.value, customTitle: true })}
            placeholder="Note title"
            aria-label="Note title"
          />

          <textarea
            className="note-content"
            value={activeNote.content}
            onChange={e => updateActive({ content: e.target.value })}
            placeholder="Start writing, or tap Start recording to dictate..."
            aria-label="Note content"
          />

          {interim && (
            <div className="live-transcript">
              <span className="live-dot" />
              {interim}
            </div>
          )}

          <div className="editor-footer">
            <span>{recording ? "Listening…" : "Changes save automatically"}</span>
            <span>{activeNote.content.trim() ? activeNote.content.trim().split(/\s+/).length : 0} words</span>
          </div>

          {!speechSupported && (
            <p className="notice">Speech recognition isn't available in this browser. Try Chrome.</p>
          )}
          {message && <p className="notice">{message}</p>}
        </section>
      )}
    </main>
  );
}

export default App;
