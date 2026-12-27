# Voicenote — MVP product specification

## Product
An Android-first, voice-first note-taking app. Speaking is the primary way to create content; typing remains available for editing.

## Core user journey
1. The user creates a note and starts recording.
2. Recognized words appear live while the user speaks.
3. When speech recognition returns a completed phrase / the user pauses, Voicenote applies conservative cleanup.
4. The user stops the session. The note remains saved.
5. The user can reopen the same note and dictate again. New text is appended to the existing content.
6. The user can manually edit the title and body. Changes autosave to the same note.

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

## Offline-first requirements
- SQLite is the source of truth for notes on the device.
- Note creation, editing, and reading must work without connectivity.
- Speech recognition offline capability depends on Android's speech provider and installed locale models. The app must detect capability rather than promise universal offline transcription.
- If offline transcription is unavailable, preserve any text already recognized and clearly tell the user that speech recognition needs connectivity or an installed offline language model.
- No cloud account or sync in the first milestone.

## Platform
- Android first.
- iOS is explicitly out of scope for the first release.

## Current implementation status
- Implemented in the repository: Expo Router shell, notes list, note editor, SQLite persistence, generated titles, conservative text formatting, speech-recognition integration, start/stop controls, append-to-existing-note flow.
- Not yet implemented: tested offline-model availability/download UX, robust fallback between offline and network recognition, advanced grammar correction, cloud correction provider, server API, authentication, cloud sync, audio archive/playback.
- The current cleanup helper performs deterministic formatting only. It is not an AI grammar editor. Any later correction service must follow the content-preservation rules above and must never silently replace a note with a paraphrase.
