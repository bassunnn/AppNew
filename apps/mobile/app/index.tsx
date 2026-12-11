import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CUISINE_CATALOG,
  getThemeSummaries,
  type CompanyType,
  type CuisineType,
} from '@marshrut/shared';
import {
  LocationPickerModal,
  type SelectedLocation,
} from '../src/components/LocationPickerModal';
import { useRouteState } from '../src/state/RouteContext';
import { PALETTE, RADIUS } from '../src/theme/palette';

const THEMES = getThemeSummaries();
const CUISINES = CUISINE_CATALOG.filter((c) => c.id !== 'any').slice(0, 7);

const COMPANY_OPTIONS: Array<{ id: CompanyType; label: string }> = [
  { id: 'solo', label: 'Один' },
  { id: 'date', label: 'Свидание' },
  { id: 'friends', label: 'С друзьями' },
];

const DURATION_OPTIONS: Array<{ label: string; minutes: number; radius: number }> = [
  { label: '1 час · 1 км', minutes: 60, radius: 1000 },
  { label: '2 часа · 1.5 км', minutes: 120, radius: 1500 },
  { label: '3 часа · 2.5 км', minutes: 180, radius: 2500 },
];

const QUICK_PROMPTS = [
  'Кофе, книжный и рамен',
  'Свидание без алкоголя',
  'Стрит-арт и грузинская кухня',
];

export default function HomeScreen() {
  const router = useRouter();
  const { generate, isGenerating, error, clearError } = useRouteState();

  const [location, setLocation] = useState<SelectedLocation>({
    label: 'Москва · Китай-город',
    coordinates: { lat: 55.7569, lon: 37.6327 },
  });
  const [pickerVisible, setPickerVisible] = useState(false);

  const [selectedThemeId, setSelectedThemeId] = useState<string | undefined>('coffee_and_book');
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState<CompanyType | undefined>(undefined);
  const [durationIdx, setDurationIdx] = useState<number>(1);
  const [addFood, setAddFood] = useState(false);
  const [cuisine, setCuisine] = useState<CuisineType>('japanese');
  const [noAlcohol, setNoAlcohol] = useState(false);
  const [indoorOnly, setIndoorOnly] = useState(false);

  const handleBuildRoute = async () => {
    clearError();
    const chosenDuration = DURATION_OPTIONS[durationIdx] ?? DURATION_OPTIONS[1]!;

    const ok = await generate({
      origin: location.coordinates,
      originLabel: location.label,
      themeId: selectedThemeId,
      query: query.trim() || undefined,
      modifiers: {
        company,
        durationMinutes: chosenDuration.minutes,
        radiusMeters: chosenDuration.radius,
        addFood: addFood || undefined,
        cuisine: addFood ? cuisine : undefined,
        noAlcohol: noAlcohol || undefined,
        indoorOnly: indoorOnly || undefined,
      },
    });

    if (ok) {
      router.push('/route');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Верхняя шапка в стиле журнального гида */}
        <View style={styles.header}>
          <Text style={styles.kicker}>ГОРОДСКОЙ ПУТЕВОДИТЕЛЬ</Text>
          <Text style={styles.heroTitle}>Куда пойдём прямо сейчас?</Text>
          <Text style={styles.heroSubtitle}>
            За 10 секунд соберём пеший маршрут из 3–4 небанальных мест под твоё настроение.
          </Text>
        </View>

        {/* Выбор точки старта */}
        <Pressable onPress={() => setPickerVisible(true)} style={styles.locationBar}>
          <View style={styles.locationIconWrap}>
            <Ionicons name="location" size={18} color={PALETTE.accent} />
          </View>
          <View style={styles.locationTextWrap}>
            <Text style={styles.locationCaption}>Точка старта</Text>
            <Text style={styles.locationValue} numberOfLines={1}>
              {location.label}
            </Text>
          </View>
          <Text style={styles.changeText}>Изменить</Text>
        </Pressable>

        {/* Свободный текстовый запрос на русском */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>НАСТРОЕНИЕ И ПОЖЕЛАНИЯ</Text>
          <View style={styles.promptBox}>
            <Ionicons name="sparkles-outline" size={18} color={PALETTE.accent} style={styles.promptIcon} />
            <TextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                if (error) clearError();
              }}
              placeholder="Например: хочу кофе, книжный и покушать в японском ресторане"
              placeholderTextColor={PALETTE.inkMuted}
              multiline
              style={styles.promptInput}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={PALETTE.inkMuted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickPromptsRow}
          >
            {QUICK_PROMPTS.map((example) => (
              <Pressable
                key={example}
                onPress={() => {
                  setQuery(example);
                  setSelectedThemeId(undefined);
                }}
                style={styles.quickPromptChip}
              >
                <Text style={styles.quickPromptText}>{example}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Готовые тематические цепочки */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>ГОТОВЫЕ ТЕМЫ</Text>
            {selectedThemeId ? (
              <Pressable onPress={() => setSelectedThemeId(undefined)}>
                <Text style={styles.clearLink}>Определить по тексту</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.themesGrid}>
            {THEMES.map((theme) => {
              const active = selectedThemeId === theme.id;
              return (
                <Pressable
                  key={theme.id}
                  onPress={() => setSelectedThemeId(theme.id)}
                  style={[
                    styles.themeCard,
                    { backgroundColor: active ? theme.surfaceColor : PALETTE.surface },
                    active && { borderColor: theme.accentColor, borderWidth: 1.5 },
                  ]}
                >
                  <View style={styles.themeTopRow}>
                    <View style={[styles.themeDot, { backgroundColor: theme.accentColor }]} />
                    <Text style={styles.themeMeta}>
                      ~{Math.round(theme.defaultDurationMinutes / 60 * 10) / 10} ч · {(theme.defaultRadiusMeters / 1000).toFixed(1)} км
                    </Text>
                  </View>
                  <Text style={styles.themeTitle}>{theme.title}</Text>
                  <Text style={styles.themeSubtitle}>{theme.subtitle}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Быстрые модификаторы */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ПАРАМЕТРЫ ПРОГУЛКИ</Text>

          {/* Компания */}
          <View style={styles.chipsRow}>
            {COMPANY_OPTIONS.map((opt) => {
              const active = company === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setCompany(active ? undefined : opt.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Длительность и радиус */}
          <View style={styles.chipsRow}>
            {DURATION_OPTIONS.map((opt, idx) => {
              const active = durationIdx === idx;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => setDurationIdx(idx)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Доп. модификаторы */}
          <View style={styles.chipsRow}>
            <Pressable
              onPress={() => setAddFood((v) => !v)}
              style={[styles.chip, addFood && styles.chipAccent]}
            >
              <Text style={[styles.chipText, addFood && styles.chipAccentText]}>
                + Поесть
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setNoAlcohol((v) => !v)}
              style={[styles.chip, noAlcohol && styles.chipActive]}
            >
              <Text style={[styles.chipText, noAlcohol && styles.chipTextActive]}>
                Без алкоголя
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setIndoorOnly((v) => !v)}
              style={[styles.chip, indoorOnly && styles.chipActive]}
            >
              <Text style={[styles.chipText, indoorOnly && styles.chipTextActive]}>
                Крытое от дождя
              </Text>
            </Pressable>
          </View>

          {/* Выбор кухни, если включён модификатор «+ Поесть» */}
          {addFood ? (
            <View style={styles.cuisineBox}>
              <Text style={styles.cuisineTitle}>Какая кухня интересна?</Text>
              <View style={styles.chipsRow}>
                {CUISINES.map((c) => {
                  const active = cuisine === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setCuisine(c.id)}
                      style={[styles.chipSmall, active && styles.chipAccent]}
                    >
                      <Text style={[styles.chipSmallText, active && styles.chipAccentText]}>
                        {c.chipLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color={PALETTE.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Нижняя кнопка действия */}
      <View style={styles.footer}>
        <Pressable
          onPress={handleBuildRoute}
          disabled={isGenerating}
          style={({ pressed }) => [
            styles.ctaButton,
            pressed && styles.ctaButtonPressed,
            isGenerating && styles.ctaButtonDisabled,
          ]}
        >
          {isGenerating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="walk-outline" size={20} color="#FFFFFF" />
          )}
          <Text style={styles.ctaText}>
            {isGenerating ? 'Собираем маршрут...' : 'Собрать маршрут'}
          </Text>
        </Pressable>
      </View>

      <LocationPickerModal
        visible={pickerVisible}
        current={location}
        onSelect={setLocation}
        onClose={() => setPickerVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 22,
  },
  header: {
    gap: 6,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: PALETTE.accent,
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 35,
    fontWeight: '800',
    color: PALETTE.ink,
    letterSpacing: -0.6,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    color: PALETTE.inkSecondary,
  },
  locationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  locationIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PALETTE.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationTextWrap: {
    flex: 1,
  },
  locationCaption: {
    fontSize: 11,
    color: PALETTE.inkMuted,
    fontWeight: '600',
  },
  locationValue: {
    fontSize: 15,
    fontWeight: '700',
    color: PALETTE.ink,
    marginTop: 1,
  },
  changeText: {
    fontSize: 13,
    fontWeight: '600',
    color: PALETTE.accent,
  },
  section: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: PALETTE.inkMuted,
  },
  clearLink: {
    fontSize: 12,
    fontWeight: '600',
    color: PALETTE.accent,
  },
  promptBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 68,
  },
  promptIcon: {
    marginTop: 2,
  },
  promptInput: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: PALETTE.ink,
    padding: 0,
  },
  quickPromptsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  quickPromptChip: {
    backgroundColor: PALETTE.chipBg,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
  },
  quickPromptText: {
    fontSize: 12,
    color: PALETTE.inkSecondary,
    fontWeight: '500',
  },
  themesGrid: {
    gap: 10,
  },
  themeCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: PALETTE.border,
    padding: 15,
    gap: 5,
  },
  themeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  themeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  themeMeta: {
    fontSize: 12,
    color: PALETTE.inkSecondary,
    fontWeight: '500',
  },
  themeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: PALETTE.ink,
  },
  themeSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: PALETTE.inkSecondary,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: PALETTE.chipBg,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
  },
  chipActive: {
    backgroundColor: PALETTE.chipActiveBg,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipAccent: {
    backgroundColor: PALETTE.accentSoft,
    borderWidth: 1,
    borderColor: PALETTE.accent,
  },
  chipAccentText: {
    color: PALETTE.accent,
  },
  cuisineBox: {
    backgroundColor: PALETTE.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: PALETTE.border,
    padding: 12,
    gap: 8,
  },
  cuisineTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: PALETTE.inkSecondary,
  },
  chipSmall: {
    backgroundColor: PALETTE.chipBg,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  chipSmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PALETTE.dangerSoft,
    padding: 12,
    borderRadius: RADIUS.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: PALETTE.danger,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 18,
    backgroundColor: PALETTE.bg,
    borderTopWidth: 1,
    borderTopColor: PALETTE.border,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: PALETTE.accent,
    paddingVertical: 16,
    borderRadius: RADIUS.pill,
    shadowColor: PALETTE.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  ctaButtonPressed: {
    backgroundColor: PALETTE.accentPressed,
  },
  ctaButtonDisabled: {
    opacity: 0.72,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
