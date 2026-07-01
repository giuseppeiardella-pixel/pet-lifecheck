import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ImageBackground,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { usePets } from '@/src/contexts/PetContext';
import { useAuth } from '@/src/contexts/AuthContext';
import { api } from '@/src/api';
import { theme } from '@/src/theme';

const HERO_FALLBACK =
  'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=1200&q=80';

export default function Home() {
  const { pets, selected, selectPet, loading, refresh } = usePets();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [reminders, setReminders] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadReminders = useCallback(async () => {
    try {
      const list = await api.upcomingReminders();
      setReminders(list);
    } catch (e) {
      console.warn(e);
    }
  }, []);

  useEffect(() => {
    loadReminders();
  }, [loadReminders, selected?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refresh(), loadReminders()]);
    setRefreshing(false);
  };

  const pet = selected;
  const heroUri = pet?.photo_base64 ? `data:image/jpeg;base64,${pet.photo_base64}` : HERO_FALLBACK;

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="home-screen">
      <ScrollView
        contentContainerStyle={{ paddingBottom: theme.spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.brand} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>BENTORNATO</Text>
            <Text style={styles.greeting}>{user?.name?.split(' ')[0] || 'Ciao'}</Text>
          </View>
          <Pressable testID="logout-btn" onPress={signOut} style={styles.iconBtn}>
            <Feather name="log-out" size={18} color={theme.colors.brand} />
          </Pressable>
        </View>

        {loading ? (
          <View style={{ padding: theme.spacing.xxl, alignItems: 'center' }}>
            <ActivityIndicator color={theme.colors.brand} />
          </View>
        ) : pets.length === 0 ? (
          <View style={styles.emptyCard} testID="empty-pets">
            <Feather name="heart" size={28} color={theme.colors.brandSecondary} />
            <Text style={styles.emptyTitle}>Aggiungi il tuo primo animale</Text>
            <Text style={styles.emptySub}>Crea un profilo per iniziare il diario di salute.</Text>
            <Pressable
              testID="add-first-pet-btn"
              style={styles.primaryBtn}
              onPress={() => router.push('/pet/add')}
            >
              <Feather name="plus" size={16} color={theme.colors.onBrandPrimary} />
              <Text style={styles.primaryBtnText}>Aggiungi animale</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Pet selector chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              style={styles.chipsScroll}
            >
              {pets.map((p) => {
                const active = p.id === pet?.id;
                return (
                  <Pressable
                    key={p.id}
                    testID={`pet-chip-${p.id}`}
                    onPress={() => selectPet(p.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
                      {p.name}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                testID="add-pet-chip"
                onPress={() => router.push('/pet/add')}
                style={[styles.chip, styles.chipAdd]}
              >
                <Feather name="plus" size={14} color={theme.colors.brand} />
                <Text style={[styles.chipText, { color: theme.colors.brand }]}>Aggiungi</Text>
              </Pressable>
            </ScrollView>

            {/* Hero pet card */}
            {pet && (
              <Pressable
                testID="pet-hero-card"
                onPress={() => router.push(`/pet/${pet.id}`)}
                style={styles.hero}
              >
                <ImageBackground source={{ uri: heroUri }} style={styles.heroBg} imageStyle={styles.heroImg}>
                  <LinearGradient
                    colors={['transparent', 'rgba(10,64,48,0.85)']}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.heroContent}>
                    <Text style={styles.heroName}>{pet.name}</Text>
                    <Text style={styles.heroMeta}>
                      {pet.species} {pet.breed ? `· ${pet.breed}` : ''}
                      {pet.weight_kg ? ` · ${pet.weight_kg} kg` : ''}
                    </Text>
                  </View>
                </ImageBackground>
              </Pressable>
            )}

            {/* Action cards */}
            <View style={styles.actionsGrid}>
              <ActionCard
                testID="action-diary"
                icon="book-open"
                title="Diario"
                subtitle="Sintomi e peso"
                onPress={() => router.push('/(tabs)/diary')}
              />
              <ActionCard
                testID="action-reminders"
                icon="bell"
                title="Promemoria"
                subtitle="Vaccini e farmaci"
                onPress={() => router.push('/(tabs)/reminders')}
              />
              <ActionCard
                testID="action-assistant"
                icon="message-circle"
                title="Assistente"
                subtitle="Consigli AI"
                onPress={() => router.push('/(tabs)/assistant')}
              />
              <ActionCard
                testID="action-profile"
                icon="user"
                title="Profilo"
                subtitle="Dettagli pet"
                onPress={() => pet && router.push(`/pet/${pet.id}`)}
              />
            </View>

            {/* Upcoming reminders */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Prossimi appuntamenti</Text>
              {reminders.length === 0 ? (
                <Text style={styles.muted}>Nessun promemoria attivo.</Text>
              ) : (
                reminders.slice(0, 3).map((r) => (
                  <View key={r.id} style={styles.reminderRow} testID={`home-reminder-${r.id}`}>
                    <View style={styles.reminderIcon}>
                      <Feather name="calendar" size={14} color={theme.colors.brand} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reminderTitle}>{r.title}</Text>
                      <Text style={styles.reminderMeta}>{r.category} · {r.due_date}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ActionCard({ icon, title, subtitle, onPress, testID }: any) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.actionCard, pressed && { opacity: 0.85 }]}>
      <View style={styles.actionIconWrap}>
        <Feather name={icon} size={18} color={theme.colors.brand} />
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionSub}>{subtitle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
  },
  eyebrow: { color: theme.colors.brandSecondary, fontSize: 11, letterSpacing: 3, fontWeight: '600' },
  greeting: {
    fontFamily: theme.font.display,
    fontSize: 30,
    color: theme.colors.onSurface,
    marginTop: 4,
  },
  iconBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: theme.colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: theme.colors.border,
  },
  chipsScroll: { maxHeight: 56 },
  chipsRow: { paddingHorizontal: theme.spacing.xl, gap: theme.spacing.sm, alignItems: 'center' },
  chip: {
    height: 36, paddingHorizontal: 16, borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceSecondary,
    borderWidth: 1, borderColor: theme.colors.border,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6,
    flexShrink: 0,
  },
  chipActive: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  chipText: { color: theme.colors.onSurfaceSecondary, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: theme.colors.onBrandPrimary },
  chipAdd: { borderStyle: 'dashed' },
  hero: {
    marginHorizontal: theme.spacing.xl, marginTop: theme.spacing.lg,
    borderRadius: theme.radius.lg, overflow: 'hidden',
    height: 200,
  },
  heroBg: { flex: 1, justifyContent: 'flex-end' },
  heroImg: { borderRadius: theme.radius.lg },
  heroContent: { padding: theme.spacing.lg },
  heroName: {
    color: '#FAFAF7', fontFamily: theme.font.display, fontSize: 30, fontWeight: '500',
  },
  heroMeta: { color: theme.colors.brandTertiary, fontSize: 13, marginTop: 4, textTransform: 'capitalize' },
  actionsGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    paddingHorizontal: theme.spacing.xl, marginTop: theme.spacing.xl, gap: theme.spacing.md,
  },
  actionCard: {
    width: '48%',
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  actionIconWrap: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.colors.brandTertiary,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  actionTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.onSurface },
  actionSub: { fontSize: 12, color: theme.colors.muted, marginTop: 2 },
  section: { paddingHorizontal: theme.spacing.xl, marginTop: theme.spacing.xl },
  sectionTitle: {
    fontFamily: theme.font.display, fontSize: 22, color: theme.colors.onSurface,
    marginBottom: theme.spacing.md,
  },
  muted: { color: theme.colors.muted, fontSize: 13 },
  reminderRow: {
    flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1, borderBottomColor: theme.colors.divider,
  },
  reminderIcon: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: theme.colors.brandTertiary,
    alignItems: 'center', justifyContent: 'center',
  },
  reminderTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.onSurface },
  reminderMeta: { fontSize: 12, color: theme.colors.muted, marginTop: 2, textTransform: 'capitalize' },
  emptyCard: {
    marginHorizontal: theme.spacing.xl, marginTop: theme.spacing.xxl,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xxl,
    alignItems: 'center',
    borderWidth: 1, borderColor: theme.colors.border,
  },
  emptyTitle: {
    fontFamily: theme.font.display, fontSize: 22, color: theme.colors.onSurface,
    marginTop: theme.spacing.lg, textAlign: 'center',
  },
  emptySub: { color: theme.colors.muted, fontSize: 13, marginTop: 6, textAlign: 'center' },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.brand,
    paddingHorizontal: theme.spacing.xl, paddingVertical: 12,
    borderRadius: theme.radius.pill,
  },
  primaryBtnText: { color: theme.colors.onBrandPrimary, fontWeight: '600' },
});
