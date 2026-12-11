import React, { useMemo } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { CityMap } from '../src/components/CityMap';
import { StopCard } from '../src/components/StopCard';
import { useRouteState } from '../src/state/RouteContext';
import { PALETTE, RADIUS } from '../src/theme/palette';

export default function RouteScreen() {
  const router = useRouter();
  const {
    route,
    replacingIndex,
    error,
    lastNotice,
    selectedStopIndex,
    setSelectedStopIndex,
    replaceStop,
  } = useRouteState();

  const snapPoints = useMemo(() => ['46%', '86%'], []);

  if (!route) {
    return (
      <SafeAreaView style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Маршрут пока не собран</Text>
        <Pressable onPress={() => router.replace('/')} style={styles.emptyBtn}>
          <Text style={styles.emptyBtnText}>Выбрать тему</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const walkKm = (route.totalWalkMeters / 1000).toFixed(1);

  const sheetBody = (
    <View style={styles.sheetInner}>
      {/* Заголовок и сводка маршрута */}
      <View style={styles.summaryBlock}>
        <Text style={styles.themeTitle}>{route.themeTitle}</Text>
        <Text style={styles.intentSub}>{route.parsedIntent.explanation}</Text>

        <View style={styles.metricsRow}>
          <View style={styles.metricPill}>
            <Ionicons name="walk-outline" size={14} color={PALETTE.accent} />
            <Text style={styles.metricText}>
              {route.totalWalkMinutes} мин · {walkKm} км
            </Text>
          </View>
          <View style={styles.metricPill}>
            <Ionicons name="time-outline" size={14} color={PALETTE.inkSecondary} />
            <Text style={styles.metricText}>Всего ~{route.totalDurationMinutes} мин</Text>
          </View>
          {route.weather ? (
            <View style={styles.metricPill}>
              <Ionicons name="partly-sunny-outline" size={14} color={PALETTE.olive} />
              <Text style={styles.metricText}>
                {route.weather.temperatureC > 0
                  ? `+${route.weather.temperatureC}`
                  : route.weather.temperatureC}
                °C · {route.weather.conditionLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Уведомления контекста: погода, расширение радиуса, замена точки */}
      {lastNotice ? (
        <View style={styles.noticeOlive}>
          <Ionicons name="checkmark-circle-outline" size={16} color={PALETTE.olive} />
          <Text style={styles.noticeOliveText}>{lastNotice}</Text>
        </View>
      ) : null}

      {route.notices.map((notice) => (
        <View key={notice} style={styles.noticeWarm}>
          <Ionicons name="information-circle-outline" size={16} color={PALETTE.warning} />
          <Text style={styles.noticeWarmText}>{notice}</Text>
        </View>
      ))}

      {error ? (
        <View style={styles.noticeDanger}>
          <Ionicons name="alert-circle-outline" size={16} color={PALETTE.danger} />
          <Text style={styles.noticeDangerText}>{error}</Text>
        </View>
      ) : null}

      {/* Список карточек точек маршрута */}
      <View style={styles.stopsList}>
        {route.stops.map((stop, index) => (
          <StopCard
            key={stop.id}
            stop={stop}
            index={index}
            incomingSegment={route.segments[index]}
            isSelected={selectedStopIndex === index}
            isReplacing={replacingIndex === index}
            onPress={() => setSelectedStopIndex(index)}
            onReplace={() => void replaceStop(index)}
          />
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Верхняя интерактивная карта */}
      <View style={Platform.OS === 'web' ? styles.mapHalfWeb : styles.mapFullNative}>
        <CityMap
          mode="route"
          origin={route.origin}
          stops={route.stops}
          segments={route.segments}
          selectedStopIndex={selectedStopIndex}
          onSelectStop={setSelectedStopIndex}
        />

        {/* Плавающая верхняя панель навигации */}
        <SafeAreaView style={styles.topOverlay} edges={['top']} pointerEvents="box-none">
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={PALETTE.ink} />
          </Pressable>

          <View style={styles.topPill}>
            <Text style={styles.topPillText} numberOfLines={1}>
              {route.originLabel ?? 'Старт прогулки'} · {route.stops.length} места
            </Text>
          </View>
        </SafeAreaView>
      </View>

      {/* Нижняя панель с карточками */}
      {Platform.OS === 'web' ? (
        <ScrollView style={styles.webSheet} contentContainerStyle={styles.webSheetContent}>
          {sheetBody}
        </ScrollView>
      ) : (
        <BottomSheet
          index={0}
          snapPoints={snapPoints}
          backgroundStyle={styles.sheetBackground}
          handleIndicatorStyle={styles.sheetHandle}
        >
          <BottomSheetScrollView contentContainerStyle={styles.nativeSheetContent}>
            {sheetBody}
          </BottomSheetScrollView>
        </BottomSheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  mapFullNative: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mapHalfWeb: {
    height: '45%',
    width: '100%',
    position: 'relative',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1C1B1A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  topPill: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#1C1B1A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  topPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  sheetBackground: {
    backgroundColor: PALETTE.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    shadowColor: '#1C1B1A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 8,
  },
  sheetHandle: {
    backgroundColor: PALETTE.border,
    width: 44,
  },
  nativeSheetContent: {
    paddingBottom: 42,
  },
  webSheet: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    borderTopWidth: 1,
    borderTopColor: PALETTE.border,
  },
  webSheetContent: {
    paddingBottom: 40,
  },
  sheetInner: {
    paddingHorizontal: 18,
    paddingTop: 8,
    gap: 12,
  },
  summaryBlock: {
    gap: 6,
  },
  themeTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: PALETTE.ink,
    letterSpacing: -0.4,
  },
  intentSub: {
    fontSize: 13,
    color: PALETTE.inkSecondary,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  metricText: {
    fontSize: 12,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  noticeWarm: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: PALETTE.warningSoft,
    padding: 11,
    borderRadius: RADIUS.md,
  },
  noticeWarmText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: PALETTE.warning,
  },
  noticeOlive: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: PALETTE.oliveSoft,
    padding: 11,
    borderRadius: RADIUS.md,
  },
  noticeOliveText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: PALETTE.olive,
  },
  noticeDanger: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: PALETTE.dangerSoft,
    padding: 11,
    borderRadius: RADIUS.md,
  },
  noticeDangerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: PALETTE.danger,
  },
  stopsList: {
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.bg,
    gap: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: PALETTE.ink,
  },
  emptyBtn: {
    backgroundColor: PALETTE.accent,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
