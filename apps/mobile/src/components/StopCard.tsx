import React from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_META, type RouteSegment, type RouteStop } from '@marshrut/shared';
import { PALETTE, RADIUS } from '../theme/palette';

interface StopCardProps {
  stop: RouteStop;
  index: number;
  incomingSegment?: RouteSegment;
  isSelected: boolean;
  isReplacing: boolean;
  onPress: () => void;
  onReplace: () => void;
}

export function StopCard({
  stop,
  index,
  incomingSegment,
  isSelected,
  isReplacing,
  onPress,
  onReplace,
}: StopCardProps) {
  const catMeta = CATEGORY_META[stop.category];
  const orderBadge = String(index + 1).padStart(2, '0');

  const statusStyle =
    stop.openingStatus === 'open'
      ? { bg: PALETTE.oliveSoft, text: PALETTE.olive, dot: PALETTE.olive }
      : stop.openingStatus === 'closed'
        ? { bg: PALETTE.dangerSoft, text: PALETTE.danger, dot: PALETTE.danger }
        : { bg: PALETTE.chipBg, text: PALETTE.inkSecondary, dot: PALETTE.inkMuted };

  const openExternalMap = () => {
    const { lat, lon } = stop.coordinates;
    const url = `https://yandex.ru/maps/?pt=${lon},${lat}&z=16&l=map`;
    void Linking.openURL(url);
  };

  return (
    <View style={styles.wrapper}>
      {incomingSegment ? (
        <View style={styles.walkConnector}>
          <View style={styles.walkLine} />
          <View style={styles.walkBadge}>
            <Ionicons name="walk-outline" size={14} color={PALETTE.inkSecondary} />
            <Text style={styles.walkText}>
              {incomingSegment.durationMinutes} мин пешком · {incomingSegment.distanceMeters} м
            </Text>
          </View>
          <View style={styles.walkLine} />
        </View>
      ) : null}

      <Pressable
        onPress={onPress}
        style={[styles.card, isSelected && styles.cardSelected]}
      >
        {/* Верхняя визуальная часть: фото из Wikimedia или editorial-карточка категории */}
        {stop.imageUrl ? (
          <View style={styles.photoHeader}>
            <Image source={{ uri: stop.imageUrl }} style={styles.photo} resizeMode="cover" />
            <View style={styles.orderPillOverlay}>
              <Text style={styles.orderPillText}>{orderBadge}</Text>
            </View>
            <View style={styles.categoryPillOverlay}>
              <Text style={styles.categoryPillOverlayText}>{stop.slotLabel}</Text>
            </View>
          </View>
        ) : (
          <View style={[styles.editorialBanner, { backgroundColor: catMeta.cardBg }]}>
            <View style={styles.editorialTopRow}>
              <View style={[styles.orderPill, { backgroundColor: catMeta.cardAccent }]}>
                <Text style={styles.orderPillText}>{orderBadge}</Text>
              </View>
              <Text style={[styles.editorialSlotLabel, { color: catMeta.cardAccent }]}>
                {stop.slotLabel.toUpperCase()}
              </Text>
            </View>
            <View style={styles.editorialBottomRow}>
              <View style={[styles.iconCircle, { borderColor: `${catMeta.cardAccent}33` }]}>
                <Ionicons
                  name={catMeta.iconName as keyof typeof Ionicons.glyphMap}
                  size={22}
                  color={catMeta.cardAccent}
                />
              </View>
              <Text style={styles.stayHint}>~{stop.estimatedStayMinutes} мин здесь</Text>
            </View>
          </View>
        )}

        <View style={styles.body}>
          <Text style={styles.name}>{stop.name}</Text>

          {stop.address ? (
            <View style={styles.addressRow}>
              <Ionicons name="location-outline" size={14} color={PALETTE.inkMuted} />
              <Text style={styles.address}>{stop.address}</Text>
            </View>
          ) : null}

          {/* Честный статус часов работы */}
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: statusStyle.dot }]} />
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {stop.openingStatusLabel}
            </Text>
          </View>

          {/* Объяснение роли в маршруте */}
          <Text style={styles.whyHere}>{stop.whyHere}</Text>

          {stop.description ? (
            <Text style={styles.description} numberOfLines={2}>
              {stop.description}
            </Text>
          ) : null}

          {/* Теги из OSM */}
          {stop.tags.length > 0 ? (
            <View style={styles.tagsRow}>
              {stop.tags.map((tag) => (
                <View key={tag} style={styles.tagChip}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Действия карточки */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={onReplace}
              disabled={isReplacing}
              style={({ pressed }) => [
                styles.replaceButton,
                pressed && styles.replaceButtonPressed,
              ]}
            >
              {isReplacing ? (
                <ActivityIndicator size="small" color={PALETTE.accent} />
              ) : (
                <Ionicons name="swap-horizontal-outline" size={16} color={PALETTE.accent} />
              )}
              <Text style={styles.replaceButtonText}>
                {isReplacing ? 'Подбираем...' : 'Заменить место'}
              </Text>
            </Pressable>

            <Pressable onPress={openExternalMap} style={styles.mapLinkButton}>
              <Ionicons name="navigate-outline" size={15} color={PALETTE.inkSecondary} />
              <Text style={styles.mapLinkText}>На карте</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 4,
  },
  walkConnector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  walkLine: {
    flex: 1,
    height: 1,
    backgroundColor: PALETTE.border,
  },
  walkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: PALETTE.surfaceMuted,
  },
  walkText: {
    fontSize: 12,
    color: PALETTE.inkSecondary,
    fontWeight: '500',
  },
  card: {
    backgroundColor: PALETTE.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: PALETTE.border,
    overflow: 'hidden',
    shadowColor: '#1C1B1A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardSelected: {
    borderColor: PALETTE.accent,
    borderWidth: 1.5,
  },
  photoHeader: {
    height: 148,
    position: 'relative',
    backgroundColor: PALETTE.surfaceMuted,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  orderPillOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: PALETTE.ink,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  categoryPillOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(250, 247, 242, 0.94)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  categoryPillOverlayText: {
    fontSize: 11,
    fontWeight: '600',
    color: PALETTE.ink,
  },
  editorialBanner: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  editorialTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orderPill: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  orderPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  editorialSlotLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  editorialBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stayHint: {
    fontSize: 12,
    color: PALETTE.inkSecondary,
    fontWeight: '500',
  },
  body: {
    padding: 16,
    gap: 10,
  },
  name: {
    fontSize: 19,
    fontWeight: '700',
    color: PALETTE.ink,
    letterSpacing: -0.3,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: -4,
  },
  address: {
    fontSize: 13,
    color: PALETTE.inkSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  whyHere: {
    fontSize: 14,
    lineHeight: 20,
    color: PALETTE.ink,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    color: PALETTE.inkSecondary,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    backgroundColor: PALETTE.chipBg,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 12,
    color: PALETTE.inkSecondary,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PALETTE.surfaceMuted,
  },
  replaceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: PALETTE.accentSoft,
  },
  replaceButtonPressed: {
    opacity: 0.78,
  },
  replaceButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: PALETTE.accent,
  },
  mapLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  mapLinkText: {
    fontSize: 13,
    color: PALETTE.inkSecondary,
    fontWeight: '500',
  },
});
