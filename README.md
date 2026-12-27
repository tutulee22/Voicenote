# Voicenote

Voicenote is a voice-note application with an Expo / React Native mobile client and a Node.js API.

## Repository layout

```text
Voicenote/
├── mobile/                 # Expo + React Native application
│   ├── app/                # Expo Router routes and layouts
│   │   ├── (auth)/         # Sign-in and registration screens
│   │   └── (main)/         # Authenticated application screens
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── services/
│   │   │   ├── api/
│   │   │   └── audio/
│   │   ├── storage/
│   │   ├── types/
│   │   └── utils/
│   └── tests/
├── server/                 # Node.js backend API
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   └── utils/
│   └── tests/
├── shared/                 # Types and constants shared across projects
│   ├── types/
│   └── constants/
└── docs/                   # Architecture and API documentation
```

## Initial architecture

- **Mobile:** Expo, React Native, TypeScript, and Expo Router.
- **Backend:** Node.js API, initially JavaScript.
- **Audio:** Keep recording, playback, and upload logic in dedicated mobile and server services.
- **Authentication:** Isolate authentication routes, controllers, middleware, and client-side session handling.
- **Configuration:** Keep secrets in environment variables. Never commit real `.env` files.

This commit establishes the intended layout only. Dependencies, database, authentication strategy, and audio-storage provider will be selected before implementation.
