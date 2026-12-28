# Voicenote — MVP product specification

## Product
A voice-first note-taking web app. Speaking is the primary way to create content; typing remains available for editing.

## Core user journey
1. The user creates a note and starts dictation.
2. Recognized words appear while the user speaks, subject to browser speech-recognition support.
3. The user stops dictation. Completed text remains in the note.
4. The user can reopen the same note and dictate again. New text is appended to the existing content.
5. The user can manually edit the title and body. Changes autosave to the same note.

## Content rules
- Correct recognition/typing errors where reliably identifiable.
- Improve punctuation, capitalization, and sentence boundaries.
- Preserve wording, meaning, details, and repetitions.
- Never summarize, paraphrase, remove ideas, or add content.
- Do not overwrite existing note content when resuming dictation.

## Notes list
- One chronological list.
- Each row displays an automatically generated, editable title and date.
- No folders, tags, notebooks, or categories in the MVP.

## Local storage and offline behaviour
- IndexedDB is the source of truth for notes in the browser.
- Note creation, editing, and reading should work offline after the app has loaded.
- Speech recognition uses the browser's Web Speech API when available. Recognition support, language availability, and offline capability depend on the browser and its speech provider.
- The app must not promise universal offline dictation.
- No cloud account or sync in the first milestone.

## Platform
- Web first.
- The earlier Android implementation is retained in `mobile/` during the migration and is not the current development target.

## Current implementation status
- Implemented in `web/`: React/Vite application shell, notes list, note editor, IndexedDB persistence, generated titles, browser speech recognition, start/stop controls, and append-to-existing-note flow.
- Not yet implemented: conservative transcript cleanup, installable/offline PWA support, robust cross-browser speech support, tested offline speech recognition, server API, authentication, or cloud sync.
- The current web app does not include an AI grammar editor. Any later correction service must follow the content-preservation rules above and must never silently replace a note with a paraphrase.
