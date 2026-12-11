import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import type { Coordinates, GeocodeResult } from '@marshrut/shared';
import { reverseGeocode, searchLocations } from '../services/api';
import { PALETTE, RADIUS } from '../theme/palette';
import { CityMap } from './CityMap';

export interface SelectedLocation {
  coordinates: Coordinates;
  label: string;
}

const CITY_PRESETS: SelectedLocation[] = [
  { label: 'Москва · Китай-город', coordinates: { lat: 55.7569, lon: 37.6327 } },
  { label: 'Санкт-Петербург · Рубинштейна', coordinates: { lat: 59.9301, lon: 30.3446 } },
  { label: 'Казань · ул. Баумана', coordinates: { lat: 55.7903, lon: 49.1135 } },
  { label: 'Алматы · пр. Жибек Жолы', coordinates: { lat: 43.2617, lon: 76.9455 } },
];

interface LocationPickerModalProps {
  visible: boolean;
  current: SelectedLocation;
  onSelect: (location: SelectedLocation) => void;
  onClose: () => void;
}

export function LocationPickerModal({
  visible,
  current,
  onSelect,
  onClose,
}: LocationPickerModalProps) {
  const [tab, setTab] = useState<'search' | 'map'>('search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pinCoords, setPinCoords] = useState<Coordinates>(current.coordinates);
  const [pinLabel, setPinLabel] = useState<string>(current.label);

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setSearching(true);
    setStatusError(null);
    try {
      const items = await searchLocations(trimmed, current.coordinates);
      setResults(items);
      if (items.length === 0) {
        setStatusError('Ничего не найдено — попробуй указать город или станцию метро.');
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Ошибка поиска локации');
    } finally {
      setSearching(false);
    }
  };

  const handleUseGps = async () => {
    setGpsLoading(true);
    setStatusError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatusError('Нет доступа к геолокации. Выбери точку на карте или через поиск.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      const rev = await reverseGeocode(coords).catch(() => null);
      onSelect({
        coordinates: coords,
        label: rev ? `Рядом · ${rev}` : 'Моё местоположение',
      });
      onClose();
    } catch {
      setStatusError('Не удалось определить GPS-позицию. Выбери адрес или пин на карте.');
    } finally {
      setGpsLoading(false);
    }
  };

  const handleMapPick = async (coords: Coordinates) => {
    setPinCoords(coords);
    setPinLabel(`${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`);
    const rev = await reverseGeocode(coords).catch(() => null);
    if (rev) setPinLabel(rev);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Точка старта</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color={PALETTE.ink} />
          </Pressable>
        </View>

        {/* Переключатель Поиск / Пин на карте */}
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setTab('search')}
            style={[styles.tabBtn, tab === 'search' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'search' && styles.tabTextActive]}>
              Поиск и метро
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setPinCoords(current.coordinates);
              setPinLabel(current.label);
              setTab('map');
            }}
            style={[styles.tabBtn, tab === 'map' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'map' && styles.tabTextActive]}>
              Пин на карте
            </Text>
          </Pressable>
        </View>

        {tab === 'search' ? (
          <View style={styles.content}>
            <Pressable onPress={handleUseGps} style={styles.gpsButton}>
              {gpsLoading ? (
                <ActivityIndicator size="small" color={PALETTE.olive} />
              ) : (
                <Ionicons name="locate-outline" size={19} color={PALETTE.olive} />
              )}
              <Text style={styles.gpsText}>Определить мою геолокацию (GPS)</Text>
            </Pressable>

            <View style={styles.searchRow}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                placeholder="Станция метро, район или адрес..."
                placeholderTextColor={PALETTE.inkMuted}
                style={styles.searchInput}
              />
              <Pressable onPress={handleSearch} style={styles.searchBtn}>
                {searching ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="search" size={18} color="#FFFFFF" />
                )}
              </Pressable>
            </View>

            {statusError ? <Text style={styles.errorText}>{statusError}</Text> : null}

            {results.length > 0 ? (
              <FlatList
                data={results}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      onSelect({
                        coordinates: item.coordinates,
                        label: item.label,
                      });
                      onClose();
                    }}
                    style={styles.resultRow}
                  >
                    <Ionicons
                      name={item.kind === 'metro' ? 'subway-outline' : 'location-outline'}
                      size={18}
                      color={PALETTE.accent}
                    />
                    <View style={styles.resultTextWrap}>
                      <Text style={styles.resultTitle}>{item.label}</Text>
                      {item.sublabel ? (
                        <Text style={styles.resultSub}>{item.sublabel}</Text>
                      ) : null}
                    </View>
                  </Pressable>
                )}
              />
            ) : (
              <View style={styles.presetsWrap}>
                <Text style={styles.sectionCaption}>БЫСТРЫЙ СТАРТ ПО ГОРОДАМ</Text>
                {CITY_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.label}
                    onPress={() => {
                      onSelect(preset);
                      onClose();
                    }}
                    style={styles.resultRow}
                  >
                    <Ionicons name="compass-outline" size={18} color={PALETTE.inkSecondary} />
                    <Text style={styles.resultTitle}>{preset.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.mapTab}>
            <Text style={styles.mapHint}>Нажми на карту или перетащи маркер в точку старта</Text>
            <View style={styles.mapBox}>
              <CityMap mode="picker" origin={pinCoords} onPickLocation={handleMapPick} />
            </View>
            <View style={styles.mapFooter}>
              <Text style={styles.pinLabel} numberOfLines={1}>
                {pinLabel}
              </Text>
              <Pressable
                onPress={() => {
                  onSelect({ coordinates: pinCoords, label: pinLabel });
                  onClose();
                }}
                style={styles.confirmPinBtn}
              >
                <Text style={styles.confirmPinText}>Выбрать эту точку</Text>
              </Pressable>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: PALETTE.ink,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PALETTE.chipBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 20,
    backgroundColor: PALETTE.chipBg,
    borderRadius: RADIUS.pill,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: PALETTE.surface,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: PALETTE.inkSecondary,
  },
  tabTextActive: {
    color: PALETTE.ink,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    gap: 12,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PALETTE.oliveSoft,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
  },
  gpsText: {
    fontSize: 14,
    fontWeight: '600',
    color: PALETTE.olive,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: PALETTE.ink,
  },
  searchBtn: {
    width: 48,
    borderRadius: RADIUS.md,
    backgroundColor: PALETTE.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 13,
    color: PALETTE.danger,
  },
  listContent: {
    gap: 8,
    paddingBottom: 24,
  },
  presetsWrap: {
    marginTop: 8,
    gap: 8,
  },
  sectionCaption: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: PALETTE.inkMuted,
    marginBottom: 4,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PALETTE.surface,
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  resultTextWrap: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  resultSub: {
    fontSize: 12,
    color: PALETTE.inkSecondary,
    marginTop: 2,
  },
  mapTab: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  mapHint: {
    fontSize: 13,
    color: PALETTE.inkSecondary,
  },
  mapBox: {
    flex: 1,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  mapFooter: {
    gap: 10,
  },
  pinLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  confirmPinBtn: {
    backgroundColor: PALETTE.accent,
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
  },
  confirmPinText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
