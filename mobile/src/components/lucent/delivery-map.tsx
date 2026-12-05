import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewProps } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { KATHMANDU_CENTER, NEPAL_BOUNDS } from '../../lib/geo';

// react-native-webview 14's class types collapse props to `never` under TS 6.
const MapView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

interface Props {
  latitude: number | null;
  longitude: number | null;
  onPick: (latitude: number, longitude: number) => void;
  height?: number;
  fill?: boolean;
}

// shortcut: Leaflet + OSM tiles load from a CDN at runtime; self-host them if
// offline use or CDN reliability matters.
const HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { height: 100%; margin: 0; background: #EEF0EC; }
  .leaflet-control-attribution { font-size: 9px; }
  .pin { width: 26px; height: 26px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: #2D5A3D; border: 3px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.35); }
</style>
</head>
<body>
<div id="map"></div>
<script>
  function post(payload) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch (e) {}
  }
  window.onerror = function (message) {
    post({ type: 'error', message: String(message) });
  };
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  if (!window.L) {
    post({ type: 'error', message: 'Could not load OpenStreetMap.' });
  } else {
    var map = L.map('map', {
      maxBounds: [[${NEPAL_BOUNDS.minLat}, ${NEPAL_BOUNDS.minLng}], [${NEPAL_BOUNDS.maxLat}, ${NEPAL_BOUNDS.maxLng}]],
      maxBoundsViscosity: 0.8,
      zoomControl: false
    }).setView([${KATHMANDU_CENTER.latitude}, ${KATHMANDU_CENTER.longitude}], 13);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    var pinIcon = L.divIcon({
      className: '',
      html: '<div class="pin"></div>',
      iconSize: [26, 26],
      iconAnchor: [13, 26]
    });
    var marker = null;

    function place(lat, lng, center) {
      if (!marker) {
        marker = L.marker([lat, lng], { draggable: true, icon: pinIcon }).addTo(map);
        marker.on('dragend', function () {
          var p = marker.getLatLng();
          post({ type: 'pick', latitude: p.lat, longitude: p.lng });
        });
      } else {
        marker.setLatLng([lat, lng]);
      }
      if (center) map.setView([lat, lng], Math.max(map.getZoom(), 16));
    }

    window.setPin = function (lat, lng) { place(lat, lng, true); };

    map.on('click', function (e) {
      place(e.latlng.lat, e.latlng.lng, false);
      post({ type: 'pick', latitude: e.latlng.lat, longitude: e.latlng.lng });
    });

    setTimeout(function () { map.invalidateSize(); }, 150);
    post({ type: 'ready' });
  }
</script>
</body>
</html>`;

export function DeliveryMap({ latitude, longitude, onPick, height = 200, fill }: Props) {
  const mapRef = useRef<WebView>(null);
  const readyRef = useRef(false);
  const lastPicked = useRef('');
  const coords = useRef({ latitude, longitude });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    coords.current = { latitude, longitude };
  }, [latitude, longitude]);

  const injectPin = useCallback((lat: number, lng: number) => {
    mapRef.current?.injectJavaScript(`window.setPin(${lat}, ${lng}); true;`);
  }, []);

  // Apply pins chosen outside the map (saved location, search result).
  useEffect(() => {
    if (latitude == null || longitude == null) return;
    if (lastPicked.current === `${latitude},${longitude}`) return;
    if (!readyRef.current) return;
    injectPin(latitude, longitude);
  }, [latitude, longitude, injectPin]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data?.type === 'ready') {
        readyRef.current = true;
        setReady(true);
        setFailed('');
        if (coords.current.latitude != null && coords.current.longitude != null) {
          injectPin(coords.current.latitude, coords.current.longitude);
        }
        return;
      }
      if (data?.type === 'error') {
        setFailed('The map could not load. Check your connection.');
        return;
      }
      if (typeof data?.latitude === 'number' && typeof data?.longitude === 'number') {
        lastPicked.current = `${data.latitude},${data.longitude}`;
        // Tapping is relative to the pin we already placed, so keep it in place.
        coords.current = { latitude: data.latitude, longitude: data.longitude };
        onPick(data.latitude, data.longitude);
      }
    } catch {
      // ignore malformed messages
    }
  };

  const retry = () => {
    readyRef.current = false;
    setReady(false);
    setFailed('');
    setAttempt((n) => n + 1);
  };

  return (
    <View style={[styles.wrap, fill ? styles.fill : { height }]}>
      <MapView
        key={attempt}
        ref={mapRef}
        source={{ html: HTML }}
        originWhitelist={['*']}
        onMessage={handleMessage}
        onError={() => setFailed('The map could not load. Check your connection.')}
        setSupportMultipleWindows={false}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        androidLayerType="hardware"
        style={styles.web}
      />

      {!ready && !failed && (
        <View style={styles.overlay}>
          <ActivityIndicator color="#2D5A3D" />
        </View>
      )}

      {failed ? (
        <Pressable style={styles.overlay} onPress={retry}>
          <Text style={styles.error}>{failed}</Text>
          <Text style={styles.retry}>Tap to retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    marginTop: 8,
    backgroundColor: '#EEF0EC',
  },
  fill: {
    flex: 1,
  },
  web: {
    flex: 1,
    backgroundColor: '#EEF0EC',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(238, 240, 236, 0.9)',
    paddingHorizontal: 24,
  },
  error: {
    fontSize: 13,
    color: '#B54A4A',
    textAlign: 'center',
  },
  retry: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#2D5A3D',
  },
});
