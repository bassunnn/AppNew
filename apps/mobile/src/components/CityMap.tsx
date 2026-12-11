import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { Coordinates, RouteSegment, RouteStop } from '@marshrut/shared';
import { PALETTE } from '../theme/palette';

interface CityMapProps {
  mode: 'route' | 'picker';
  origin: Coordinates;
  stops?: RouteStop[];
  segments?: RouteSegment[];
  selectedStopIndex?: number | null;
  onSelectStop?: (index: number) => void;
  onPickLocation?: (coords: Coordinates) => void;
}

function buildLeafletHtml(props: {
  mode: 'route' | 'picker';
  origin: Coordinates;
  stops: RouteStop[];
  segments: RouteSegment[];
  selectedStopIndex: number | null;
}): string {
  const payloadJson = JSON.stringify({
    mode: props.mode,
    origin: props.origin,
    stops: props.stops.map((s) => ({
      lat: s.coordinates.lat,
      lon: s.coordinates.lon,
      name: s.name,
      slotLabel: s.slotLabel,
    })),
    segments: props.segments.map((seg) => seg.geometry.map((p) => [p.lat, p.lon])),
    selectedStopIndex: props.selectedStopIndex,
  });

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #FAF7F2;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .leaflet-control-attribution {
      font-size: 10px !important;
      background: rgba(250, 247, 242, 0.85) !important;
      color: #6E6A63 !important;
      border-top-left-radius: 8px;
    }
    .pin-stop {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      background: #C85A32;
      color: #FFFFFF;
      border: 3px solid #FAF7F2;
      box-shadow: 0 4px 12px rgba(28, 27, 26, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 14px;
      transition: transform 0.15s ease;
    }
    .pin-stop.active {
      background: #1C1B1A;
      transform: scale(1.18);
      border-color: #FFFFFF;
    }
    .pin-origin {
      width: 18px;
      height: 18px;
      border-radius: 999px;
      background: #5B6E52;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(91, 110, 82, 0.22);
    }
    .pin-picker {
      width: 28px;
      height: 28px;
      border-radius: 999px;
      background: #C85A32;
      border: 4px solid #FFFFFF;
      box-shadow: 0 4px 14px rgba(200, 90, 50, 0.45);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const INITIAL = ${payloadJson};

    function notifyHost(msg) {
      const str = JSON.stringify(msg);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(str);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(str, '*');
      }
    }

    const map = L.map('map', {
      zoomControl: false,
      attributionControl: true
    }).setView([INITIAL.origin.lat, INITIAL.origin.lon], 15);

    const carto = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors &middot; &copy; CARTO'
    });
    carto.on('tileerror', function() {
      if (!window.__osmFallbackAdded) {
        window.__osmFallbackAdded = true;
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
      }
    });
    carto.addTo(map);

    if (INITIAL.mode === 'picker') {
      const pickerIcon = L.divIcon({
        className: '',
        html: '<div class="pin-picker"></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      const marker = L.marker([INITIAL.origin.lat, INITIAL.origin.lon], {
        icon: pickerIcon,
        draggable: true
      }).addTo(map);

      function emitPos(latlng) {
        notifyHost({ type: 'pick', lat: latlng.lat, lon: latlng.lng });
      }

      map.on('click', function(e) {
        marker.setLatLng(e.latlng);
        emitPos(e.latlng);
      });
      marker.on('dragend', function() {
        emitPos(marker.getLatLng());
      });
    } else {
      const boundsPoints = [[INITIAL.origin.lat, INITIAL.origin.lon]];

      const originIcon = L.divIcon({
        className: '',
        html: '<div class="pin-origin"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });
      L.marker([INITIAL.origin.lat, INITIAL.origin.lon], { icon: originIcon })
        .addTo(map)
        .bindTooltip('Точка старта', { direction: 'top', offset: [0, -10] });

      for (const line of INITIAL.segments) {
        if (line.length >= 2) {
          L.polyline(line, {
            color: '#C85A32',
            weight: 4,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round',
            dashArray: '1, 0'
          }).addTo(map);
          for (const pt of line) boundsPoints.push(pt);
        }
      }

      INITIAL.stops.forEach(function(stop, idx) {
        boundsPoints.push([stop.lat, stop.lon]);
        const isActive = INITIAL.selectedStopIndex === idx;
        const icon = L.divIcon({
          className: '',
          html: '<div class="pin-stop ' + (isActive ? 'active' : '') + '">' + (idx + 1) + '</div>',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        });
        const m = L.marker([stop.lat, stop.lon], { icon: icon }).addTo(map);
        m.on('click', function() {
          notifyHost({ type: 'selectStop', index: idx });
        });
      });

      if (boundsPoints.length > 1) {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [46, 46], maxZoom: 16 });
      }
    }
  </script>
</body>
</html>`;
}

export function CityMap({
  mode,
  origin,
  stops = [],
  segments = [],
  selectedStopIndex = null,
  onSelectStop,
  onPickLocation,
}: CityMapProps) {
  const html = useMemo(
    () =>
      buildLeafletHtml({
        mode,
        origin,
        stops,
        segments,
        selectedStopIndex,
      }),
    [mode, origin, stops, segments, selectedStopIndex]
  );

  const callbacksRef = useRef({ onSelectStop, onPickLocation });
  callbacksRef.current = { onSelectStop, onPickLocation };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as {
          type?: string;
          index?: number;
          lat?: number;
          lon?: number;
        };
        if (msg.type === 'selectStop' && typeof msg.index === 'number') {
          callbacksRef.current.onSelectStop?.(msg.index);
        } else if (
          msg.type === 'pick' &&
          typeof msg.lat === 'number' &&
          typeof msg.lon === 'number'
        ) {
          callbacksRef.current.onPickLocation?.({ lat: msg.lat, lon: msg.lon });
        }
      } catch {
        // Игнорируем посторонние postMessage
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <iframe
          title="Карта маршрута"
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
      </View>
    );
  }

  const handleNativeMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        index?: number;
        lat?: number;
        lon?: number;
      };
      if (msg.type === 'selectStop' && typeof msg.index === 'number') {
        onSelectStop?.(msg.index);
      } else if (
        msg.type === 'pick' &&
        typeof msg.lat === 'number' &&
        typeof msg.lon === 'number'
      ) {
        onPickLocation?.({ lat: msg.lat, lon: msg.lon });
      }
    } catch {
      // Игнорируем некорректные сообщения
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        source={{ html }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleNativeMessage}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: PALETTE.bg,
  },
});
