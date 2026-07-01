import { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ImageBackground, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { theme } from '@/src/theme';

export default function Login() {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);

  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      console.warn('Sign in failed', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container} testID="login-screen">
      <ImageBackground
        source={{
          uri: 'https://images.pexels.com/photos/18124745/pexels-photo-18124745.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=1200&w=800',
        }}
        style={styles.bg}
        resizeMode="cover"
      >
        <LinearGradient
          colors={['rgba(10,64,48,0.35)', 'rgba(10,64,48,0.65)', 'rgba(10,64,48,0.95)']}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.topBlock}>
            <Text style={styles.eyebrow}>PET-LIFE CHECK</Text>
            <Text style={styles.title}>La salute del{'\n'}tuo compagno{'\n'}al primo posto.</Text>
            <Text style={styles.subtitle}>
              Un diario sanitario elegante per cani, gatti e amici a quattro zampe.
              Promemoria, visite veterinarie e un assistente AI personale.
            </Text>
          </View>

          <View style={styles.bottomBlock}>
            <Pressable
              testID="google-signin-button"
              onPress={onPress}
              style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.9 }]}
            >
              {busy ? (
                <ActivityIndicator color={theme.colors.brand} />
              ) : (
                <>
                  <Feather name="log-in" size={18} color={theme.colors.brand} />
                  <Text style={styles.googleBtnText}>Accedi con Google</Text>
                </>
              )}
            </Pressable>
            <Text style={styles.legal}>
              Continuando accetti i Termini e la Privacy Policy.
            </Text>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.brand },
  bg: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: theme.spacing.xl, justifyContent: 'space-between' },
  topBlock: { marginTop: theme.spacing.xl },
  eyebrow: {
    color: theme.colors.brandSecondary,
    letterSpacing: 4,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: theme.spacing.lg,
  },
  title: {
    color: theme.colors.onSurfaceInverse,
    fontFamily: theme.font.display,
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '500',
  },
  subtitle: {
    color: '#E8DFC4',
    fontSize: 14,
    lineHeight: 22,
    marginTop: theme.spacing.lg,
    maxWidth: 320,
  },
  bottomBlock: { paddingBottom: theme.spacing.lg },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFAF7',
    borderColor: theme.colors.brandSecondary,
    borderWidth: 1.5,
    borderRadius: theme.radius.pill,
    paddingVertical: 16,
    gap: theme.spacing.md,
  },
  googleBtnText: {
    color: theme.colors.brand,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  legal: {
    color: '#C8BFA3',
    fontSize: 11,
    textAlign: 'center',
    marginTop: theme.spacing.md,
  },
});
