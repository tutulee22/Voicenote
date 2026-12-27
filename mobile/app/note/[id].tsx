import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { getNote, Note, saveNoteContent, saveNoteTitle } from "@/storage/notes";
import { cleanTranscript, makeTitle } from "@/utils/text";

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [interim, setInterim] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("Saved on this device");
  const finalText = useRef("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cleanupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef("");
  const titleRef = useRef("");
  const titleDirty = useRef(false);
  const titleCustom = useRef(false);

  useEffect(() => { contentRef.current = content; }, [content]);

  useEffect(() => {
    let active = true;
    getNote(id).then((loaded) => {
      if (!active) return;
      if (!loaded) {
        router.back();
        return;
      }
      setNote(loaded);
      setTitle(loaded.title);
      titleRef.current = loaded.title;
      titleCustom.current = loaded.titleIsCustom === 1;
      setContent(loaded.content);
      contentRef.current = loaded.content;
      setBusy(false);
    });
    return () => { active = false; };
  }, [id, router]);

  const persist = useCallback((next: string) => {
    contentRef.current = next;
    setContent(next);
    setMessage("Saving…");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const cleaned = cleanTranscript(next);
      const suggested = titleCustom.current ? undefined : makeTitle(cleaned);
      await saveNoteContent(id, cleaned, suggested);
      setContent(cleaned);
      contentRef.current = cleaned;
      if (suggested) setTitle(suggested);
      setMessage("Saved on this device");
    }, 450);
  }, [id]);

  useSpeechRecognitionEvent("start", () => {
    setRecording(true);
    setMessage("Listening…");
  });

  useSpeechRecognitionEvent("result", (event) => {
    const result = event.results?.[0]?.transcript ?? "";
    if (event.isFinal) {
      finalText.current = [finalText.current, result].filter(Boolean).join(" ").trim();
      setInterim("");
      const base = contentRef.current.trim();
      const separator = base && finalText.current ? " " : "";
      const next = [base, finalText.current].filter(Boolean).join(separator);
      setMessage("Cleaning up your words…");
      if (cleanupTimer.current) clearTimeout(cleanupTimer.current);
      cleanupTimer.current = setTimeout(() => {
        persist(cleanTranscript(next));
        finalText.current = "";
      }, 1600);
    } else {
      setInterim(result);
    }
  });

  useSpeechRecognitionEvent("end", () => {
    setRecording(false);
    if (finalText.current) {
      const base = contentRef.current.trim();
      const next = [base, finalText.current].filter(Boolean).join(base ? " " : "");
      persist(cleanTranscript(next));
      finalText.current = "";
    }
    setInterim("");
  });

  useSpeechRecognitionEvent("error", (event) => {
    setRecording(false);
    setMessage("Transcription interrupted");
    if (event.error !== "no-speech") {
      Alert.alert("Speech recognition", event.message || "Speech recognition could not start. Check your device's speech services.");
    }
  });

  const startRecording = async () => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Microphone permission needed", "Allow microphone and speech recognition access in Android settings to dictate notes.");
        return;
      }
      finalText.current = "";
      setInterim("");
      ExpoSpeechRecognitionModule.start({
        lang: "en-NG",
        interimResults: true,
        continuous: true,
        addsPunctuation: true,
        androidAudioFocus: true,
      });
    } catch {
      Alert.alert("Unable to start", "Voicenote couldn't start speech recognition on this device.");
    }
  };

  const stopRecording = () => {
    if (cleanupTimer.current) clearTimeout(cleanupTimer.current);
    ExpoSpeechRecognitionModule.stop();
  };

  const onChangeContent = (value: string) => {
    contentRef.current = value;
    setContent(value);
    setMessage("Unsaved changes");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await saveNoteContent(id, value);
      setMessage("Saved on this device");
    }, 450);
  };

  const onChangeTitle = (value: string) => {
    titleRef.current = value;
    titleDirty.current = true;
    titleCustom.current = true;
    setTitle(value);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await saveNoteTitle(id, value.trim() || "Untitled note");
      setMessage("Saved on this device");
    }, 450);
  };

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (cleanupTimer.current) clearTimeout(cleanupTimer.current);
    void saveNoteContent(id, contentRef.current);
    if (titleDirty.current) {
      void saveNoteTitle(id, titleRef.current.trim() || "Untitled note");
    }
    ExpoSpeechRecognitionModule.stop();
  }, [id]);

  if (busy || !note) {
    return <View style={styles.loading}><ActivityIndicator color="#315C4B" /></View>;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton}><Text style={styles.backText}>‹</Text></Pressable>
        <Text style={styles.saved}>{message}</Text>
        <View style={{ width: 42 }} />
      </View>
      <TextInput
        value={title}
        onChangeText={onChangeTitle}
        placeholder="Note title"
        placeholderTextColor="#A0A9A1"
        style={styles.title}
        maxLength={80}
        returnKeyType="done"
      />
      <ScrollView style={styles.editorScroll} keyboardShouldPersistTaps="handled">
        <TextInput
          value={content + (interim ? (content ? " " : "") + interim : "")}
          onChangeText={onChangeContent}
          placeholder="Your words will appear here as you speak. You can also type…"
          placeholderTextColor="#A0A9A1"
          multiline
          textAlignVertical="top"
          style={styles.editor}
          editable={!recording}
        />
      </ScrollView>
      <View style={styles.bottomBar}>
        <View style={styles.recordHint}>
          <View style={[styles.dot, recording && styles.dotLive]} />
          <Text style={styles.hintText}>{recording ? "Listening to you" : "Ready when you are"}</Text>
        </View>
        <Pressable onPress={recording ? stopRecording : startRecording} style={[styles.recordButton, recording && styles.stopButton]}>
          <View style={recording ? styles.stopSquare : styles.recordCircle} />
          <Text style={styles.recordButtonText}>{recording ? "Stop" : "Record"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8F8F5", paddingHorizontal: 22, paddingTop: 54 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F8F8F5" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28 },
  backButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: "white", alignItems: "center", justifyContent: "center" },
  backText: { color: "#17241D", fontSize: 32, lineHeight: 36, marginTop: -4 },
  saved: { color: "#829087", fontSize: 11 },
  title: { color: "#17241D", fontSize: 27, fontWeight: "700", letterSpacing: -0.6, paddingVertical: 8, marginBottom: 18 },
  editorScroll: { flex: 1 },
  editor: { color: "#34443A", fontSize: 17, lineHeight: 29, minHeight: 260, padding: 0 },
  bottomBar: { paddingVertical: 18, paddingBottom: 28, borderTopWidth: 1, borderTopColor: "#E8EBE5", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  recordHint: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#A9B4AC" },
  dotLive: { backgroundColor: "#C44D3B" },
  hintText: { color: "#829087", fontSize: 12 },
  recordButton: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: "#315C4B", paddingHorizontal: 21, paddingVertical: 14, borderRadius: 26 },
  stopButton: { backgroundColor: "#A74436" },
  recordCircle: { width: 10, height: 10, borderRadius: 5, backgroundColor: "white" },
  stopSquare: { width: 10, height: 10, borderRadius: 2, backgroundColor: "white" },
  recordButtonText: { color: "white", fontWeight: "700", fontSize: 13 },
});
