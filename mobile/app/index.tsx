import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { createNote, initialiseNotes, listNotes, Note } from "@/storage/notes";
import { formatNoteDate } from "@/utils/text";

export default function HomeScreen() {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    await initialiseNotes();
    setNotes(await listNotes());
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const newNote = async () => {
    const id = await createNote();
    router.push(`/note/${id}`);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR THOUGHTS, IN WORDS</Text>
          <Text style={styles.title}>Voicenote</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={newNote} style={styles.addButton}>
          <Text style={styles.addButtonText}>＋</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Your notes</Text>
      {loading ? (
        <ActivityIndicator color="#315C4B" style={{ marginTop: 48 }} />
      ) : notes.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.micCircle}><Text style={styles.mic}>●</Text></View>
          <Text style={styles.emptyTitle}>A place for your thoughts.</Text>
          <Text style={styles.emptyBody}>Tap the button below and start speaking. Your words become notes.</Text>
          <Pressable onPress={newNote} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Start your first note</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable style={styles.noteCard} onPress={() => router.push(`/note/${item.id}`)}>
              <View style={styles.noteIcon}><Text style={styles.noteIconText}>≡</Text></View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.noteTitle}>{item.title}</Text>
                <Text numberOfLines={2} style={styles.preview}>{item.content || "No text yet"}</Text>
                <Text style={styles.date}>{formatNoteDate(item.updatedAt)}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          )}
        />
      )}
      {notes.length > 0 && (
        <Pressable onPress={newNote} style={styles.floatingButton}>
          <Text style={styles.floatingButtonText}>＋  New note</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8F8F5", paddingHorizontal: 22, paddingTop: 64 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 42 },
  eyebrow: { color: "#7A877F", fontSize: 10, letterSpacing: 2, fontWeight: "700", marginBottom: 8 },
  title: { color: "#17241D", fontSize: 34, fontWeight: "700", letterSpacing: -1 },
  addButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#315C4B", alignItems: "center", justifyContent: "center" },
  addButtonText: { color: "white", fontSize: 30, lineHeight: 34, fontWeight: "300" },
  sectionTitle: { color: "#17241D", fontSize: 17, fontWeight: "700", marginBottom: 14 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, paddingBottom: 100 },
  micCircle: { height: 76, width: 76, borderRadius: 38, backgroundColor: "#E4ECE6", alignItems: "center", justifyContent: "center", marginBottom: 22 },
  mic: { fontSize: 26, color: "#315C4B" },
  emptyTitle: { color: "#17241D", fontSize: 21, fontWeight: "700", marginBottom: 9 },
  emptyBody: { color: "#7A877F", textAlign: "center", lineHeight: 22, fontSize: 14, marginBottom: 24 },
  primaryButton: { backgroundColor: "#315C4B", paddingHorizontal: 24, paddingVertical: 15, borderRadius: 14 },
  primaryButtonText: { color: "white", fontWeight: "700", fontSize: 14 },
  list: { paddingBottom: 110, gap: 10 },
  noteCard: { backgroundColor: "white", borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", gap: 13, borderWidth: 1, borderColor: "#ECEEE9" },
  noteIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#EEF2ED", alignItems: "center", justifyContent: "center" },
  noteIconText: { color: "#315C4B", fontSize: 24 },
  noteTitle: { color: "#17241D", fontSize: 15, fontWeight: "700", marginBottom: 4 },
  preview: { color: "#7A877F", fontSize: 12, lineHeight: 18, marginBottom: 7 },
  date: { color: "#A0A9A1", fontSize: 11 },
  chevron: { color: "#A0A9A1", fontSize: 25, paddingLeft: 4 },
  floatingButton: { position: "absolute", bottom: 28, alignSelf: "center", backgroundColor: "#315C4B", paddingHorizontal: 25, paddingVertical: 15, borderRadius: 28, elevation: 5 },
  floatingButtonText: { color: "white", fontWeight: "700", fontSize: 14 },
});
