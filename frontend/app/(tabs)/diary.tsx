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

type EntryType = 'peso' | 'sintomo' | 'comportamento' | 'alimentazione' | 'altro';

const TYPES: { key: EntryType; label: string; icon: any }[] = [
  { key: 'peso', label: 'Peso', icon: 'trending-up' },
  { key: 'sintomo', label: 'Sintomo', icon: 'thermometer' },
  { key: 'comportamento', label: 'Comportamento', icon: 'activity' },
  { key: 'alimentazione', label: 'Alimentazione', icon: 'coffee' },
  { key: 'altro', label: 'Altro', icon: 'edit-3' },
];

export default function DiaryScreen() {
  const { selected, pets } = usePets();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<EntryType>('peso');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!selected) return;
    setLoading(true);
    try {
      setEntries(await api.listDiary(selected.id));
    } finally {
      setLoading(false);
    }
  }, [selected]);

  useEffect(() => { load(); }, [load]);

  const onSave = async () => {
    if (!selected || !title.trim()) return;
    setSaving(true);
    try {
      const body: any = { entry_type: entryType, title: title.trim() };
      if (note.trim()) body.note = note.trim();
      if (value.trim()) body.value = parseFloat(value.replace(',', '.'));
      await api.createDiary(selected.id, body);
      setTitle(''); setNote(''); setValue('');
      setModalOpen(false);
      await load();
    } catch (e) {
      console.warn(e);
    } finally {
      setSaving(false);
    }
  };

  if (pets.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <EmptyState title="Nessun animale" subtitle="Aggiungi un animale dalla Home per iniziare il diario." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="diary-screen">
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>DIARIO SALUTE</Text>
          <Text style={styles.title}>{selected?.name}</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={theme.colors.brand} style={{ marginTop: 32 }} />
      ) : entries.length === 0 ? (
        <EmptyState title="Nessuna nota nel diario" subtitle="Registra il primo sintomo o peso." />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: theme.spacing.xl, paddingBottom: 100 }}
          renderItem={({ item }) => (
            <View style={styles.entryCard} testID={`diary-entry-${item.id}`}>
              <View style={styles.entryIcon}>
                <Feather name={TYPES.find(t => t.key === item.entry_type)?.icon || 'edit-3'} size={16} color={theme.colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.entryTitle}>{item.title}</Text>
                {item.value != null && <Text style={styles.entryValue}>{item.value} {item.entry_type === 'peso' ? 'kg' : ''}</Text>}
                {item.note && <Text style={styles.entryNote}>{item.note}</Text>}
                <Text style={styles.entryDate}>{new Date(item.created_at).toLocaleDateString('it-IT')}</Text>
              </View>
            </View>
          )}
        />
      )}

      <Pressable
        testID="add-diary-fab"
        style={styles.fab}
        onPress={() => setModalOpen(true)}
      >
        <Feather name="plus" size={22} color={theme.colors.onBrandPrimary} />
      </Pressable>

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setModalOpen(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Nuova nota</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeRow}>
              {TYPES.map(t => (
                <Pressable
                  key={t.key}
                  testID={`type-${t.key}`}
                  onPress={() => setEntryType(t.key)}
                  style={[styles.typeChip, entryType === t.key && styles.typeChipActive]}
                >
                  <Feather name={t.icon} size={14} color={entryType === t.key ? theme.colors.onBrandPrimary : theme.colors.brand} />
                  <Text style={[styles.typeChipText, entryType === t.key && { color: theme.colors.onBrandPrimary }]}>{t.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              testID="diary-title-input"
              placeholder="Titolo"
              placeholderTextColor="#9AA59E"
              style={styles.input}
              value={title}
              onChangeText={setTitle}
            />
            {entryType === 'peso' && (
              <TextInput
                testID="diary-value-input"
                placeholder="Peso in kg"
                placeholderTextColor="#9AA59E"
                style={styles.input}
                keyboardType="decimal-pad"
                value={value}
                onChangeText={setValue}
              />
            )}
            <TextInput
              testID="diary-note-input"
              placeholder="Note (opzionale)"
              placeholderTextColor="#9AA59E"
              style={[styles.input, { height: 80 }]}
              multiline
              value={note}
              onChangeText={setNote}
            />

            <Pressable
              testID="save-diary-btn"
              style={[styles.saveBtn, (!title.trim() || saving) && { opacity: 0.5 }]}
              disabled={!title.trim() || saving}
              onPress={onSave}
            >
              {saving ? (
                <ActivityIndicator color={theme.colors.onBrandPrimary} />
              ) : (
                <Text style={styles.saveBtnText}>Salva nota</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.empty} testID="empty-state">
      <Feather name="book-open" size={32} color={theme.colors.brandSecondary} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: { paddingHorizontal: theme.spacing.xl, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md },
  eyebrow: { color: theme.colors.brandSecondary, fontSize: 11, letterSpacing: 3, fontWeight: '600' },
  title: { fontFamily: theme.font.display, fontSize: 28, color: theme.colors.onSurface, marginTop: 4 },
  entryCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  entryIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.colors.brandTertiary,
    alignItems: 'center', justifyContent: 'center',
  },
  entryTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.onSurface },
  entryValue: { fontSize: 14, color: theme.colors.brand, fontWeight: '600', marginTop: 2 },
  entryNote: { fontSize: 13, color: theme.colors.onSurfaceSecondary, marginTop: 4 },
  entryDate: { fontSize: 11, color: theme.colors.muted, marginTop: 8 },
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
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: theme.colors.border, alignSelf: 'center', marginBottom: theme.spacing.lg },
  modalTitle: { fontFamily: theme.font.display, fontSize: 24, color: theme.colors.onSurface, marginBottom: theme.spacing.lg },
  typeRow: { gap: theme.spacing.sm, paddingVertical: 4 },
  typeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, height: 36, borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceSecondary,
    borderWidth: 1, borderColor: theme.colors.border,
    flexShrink: 0,
  },
  typeChipActive: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  typeChipText: { color: theme.colors.brand, fontWeight: '600', fontSize: 13 },
  input: {
    borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg, paddingVertical: 12,
    fontSize: 15, color: theme.colors.onSurface,
    marginTop: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  saveBtn: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.brand,
    borderRadius: theme.radius.pill,
    paddingVertical: 14, alignItems: 'center',
  },
  saveBtnText: { color: theme.colors.onBrandPrimary, fontWeight: '700', fontSize: 15 },
});
