import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, Modal, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { usePets } from '@/src/contexts/PetContext';
import { api } from '@/src/api';
import { theme } from '@/src/theme';

type Cat = 'vaccino' | 'farmaco' | 'antiparassitario' | 'visita' | 'altro';
const CATS: { key: Cat; label: string; icon: any }[] = [
  { key: 'vaccino', label: 'Vaccino', icon: 'shield' },
  { key: 'farmaco', label: 'Farmaco', icon: 'plus-circle' },
  { key: 'antiparassitario', label: 'Antiparassitario', icon: 'droplet' },
  { key: 'visita', label: 'Visita', icon: 'briefcase' },
  { key: 'altro', label: 'Altro', icon: 'tag' },
];

export default function RemindersScreen() {
  const { selected, pets } = usePets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<Cat>('vaccino');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!selected) return;
    setLoading(true);
    try { setItems(await api.listReminders(selected.id)); } finally { setLoading(false); }
  }, [selected]);

  useEffect(() => { load(); }, [load]);

  const onSave = async () => {
    if (!selected || !title.trim() || !dueDate.trim()) return;
    setSaving(true);
    try {
      await api.createReminder(selected.id, {
        category: cat, title: title.trim(), due_date: dueDate.trim(),
        note: note.trim() || undefined,
      });
      setTitle(''); setNote(''); setDueDate('');
      setOpen(false);
      await load();
    } finally { setSaving(false); }
  };

  const onToggle = async (id: string) => {
    await api.toggleReminder(id);
    await load();
  };
  const onDelete = async (id: string) => {
    await api.deleteReminder(id);
    await load();
  };

  if (pets.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.empty}>
          <Feather name="bell-off" size={32} color={theme.colors.brandSecondary} />
          <Text style={styles.emptyTitle}>Nessun animale</Text>
          <Text style={styles.emptySub}>Aggiungi un animale dalla Home.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="reminders-screen">
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>PROMEMORIA</Text>
          <Text style={styles.title}>{selected?.name}</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.colors.brand} style={{ marginTop: 32 }} />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="bell" size={32} color={theme.colors.brandSecondary} />
          <Text style={styles.emptyTitle}>Nessun promemoria</Text>
          <Text style={styles.emptySub}>Aggiungi vaccini, farmaci o visite veterinarie.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: theme.spacing.xl, paddingBottom: 100 }}
          renderItem={({ item }) => (
            <View style={styles.row} testID={`reminder-${item.id}`}>
              <Pressable onPress={() => onToggle(item.id)} style={[styles.check, item.done && styles.checkDone]}>
                {item.done && <Feather name="check" size={14} color={theme.colors.onBrandPrimary} />}
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, item.done && styles.rowTitleDone]}>{item.title}</Text>
                <Text style={styles.rowMeta}>{item.category} · {item.due_date}</Text>
                {item.note && <Text style={styles.rowNote}>{item.note}</Text>}
              </View>
              <Pressable onPress={() => onDelete(item.id)} testID={`delete-reminder-${item.id}`}>
                <Feather name="trash-2" size={16} color={theme.colors.muted} />
              </Pressable>
            </View>
          )}
        />
      )}

      <Pressable testID="add-reminder-fab" style={styles.fab} onPress={() => setOpen(true)}>
        <Feather name="plus" size={22} color={theme.colors.onBrandPrimary} />
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Nuovo promemoria</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeRow}>
              {CATS.map(c => (
                <Pressable
                  key={c.key}
                  testID={`cat-${c.key}`}
                  onPress={() => setCat(c.key)}
                  style={[styles.typeChip, cat === c.key && styles.typeChipActive]}
                >
                  <Feather name={c.icon} size={14} color={cat === c.key ? theme.colors.onBrandPrimary : theme.colors.brand} />
                  <Text style={[styles.typeChipText, cat === c.key && { color: theme.colors.onBrandPrimary }]}>{c.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              testID="reminder-title-input"
              placeholder="Titolo (es. Vaccino esavalente)"
              placeholderTextColor="#9AA59E"
              style={styles.input}
              value={title}
              onChangeText={setTitle}
            />
            <TextInput
              testID="reminder-date-input"
              placeholder="Data (YYYY-MM-DD)"
              placeholderTextColor="#9AA59E"
              style={styles.input}
              value={dueDate}
              onChangeText={setDueDate}
            />
            <TextInput
              testID="reminder-note-input"
              placeholder="Note (opzionale)"
              placeholderTextColor="#9AA59E"
              style={[styles.input, { height: 70 }]}
              multiline
              value={note}
              onChangeText={setNote}
            />

            <Pressable
              testID="save-reminder-btn"
              style={[styles.saveBtn, (!title.trim() || !dueDate.trim() || saving) && { opacity: 0.5 }]}
              disabled={!title.trim() || !dueDate.trim() || saving}
              onPress={onSave}
            >
              {saving ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.saveBtnText}>Salva promemoria</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: { paddingHorizontal: theme.spacing.xl, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md },
  eyebrow: { color: theme.colors.brandSecondary, fontSize: 11, letterSpacing: 3, fontWeight: '600' },
  title: { fontFamily: theme.font.display, fontSize: 28, color: theme.colors.onSurface, marginTop: 4 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.radius.md, padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  check: {
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 1.5, borderColor: theme.colors.brand,
    alignItems: 'center', justifyContent: 'center',
  },
  checkDone: { backgroundColor: theme.colors.brand },
  rowTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.onSurface },
  rowTitleDone: { textDecorationLine: 'line-through', color: theme.colors.muted },
  rowMeta: { fontSize: 12, color: theme.colors.muted, marginTop: 2, textTransform: 'capitalize' },
  rowNote: { fontSize: 13, color: theme.colors.onSurfaceSecondary, marginTop: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xxl },
  emptyTitle: { fontFamily: theme.font.display, fontSize: 22, marginTop: theme.spacing.lg, color: theme.colors.onSurface },
  emptySub: { color: theme.colors.muted, marginTop: 6, textAlign: 'center' },
  fab: {
    position: 'absolute', right: theme.spacing.xl, bottom: theme.spacing.lg,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: theme.colors.brand,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,43,31,0.45)' },
  modalCard: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: theme.spacing.xl, paddingBottom: theme.spacing.xxl,
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: theme.colors.border, alignSelf: 'center', marginBottom: theme.spacing.lg },
  modalTitle: { fontFamily: theme.font.display, fontSize: 24, color: theme.colors.onSurface, marginBottom: theme.spacing.lg },
  typeRow: { gap: theme.spacing.sm, paddingVertical: 4 },
  typeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, height: 36, borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceSecondary,
    borderWidth: 1, borderColor: theme.colors.border, flexShrink: 0,
  },
  typeChipActive: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  typeChipText: { color: theme.colors.brand, fontWeight: '600', fontSize: 13 },
  input: {
    borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg, paddingVertical: 12,
    fontSize: 15, color: theme.colors.onSurface,
    marginTop: theme.spacing.md, backgroundColor: theme.colors.surface,
  },
  saveBtn: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.brand,
    borderRadius: theme.radius.pill, paddingVertical: 14, alignItems: 'center',
  },
  saveBtnText: { color: theme.colors.onBrandPrimary, fontWeight: '700', fontSize: 15 },
});
