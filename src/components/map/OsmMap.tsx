import React, { useMemo, useRef, useState } from 'react';
import { Image, LayoutChangeEvent, PanResponder, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Crosshair, Minus, Plus } from 'lucide-react-native';
import { useTheme } from '@/design-system';

// A small, dependency-free map: OpenStreetMap tiles laid out with plain
// <Image>s around one pin. Drag to pan, +/− to zoom, re-centre to snap back.

const TILE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;
// OSM's tile policy asks apps to identify themselves.
const TILE_HEADERS = { 'User-Agent': 'IRIS-Attendance/1.0 (mobile app)' };

function project(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const latR = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n * TILE,
    y: ((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n * TILE,
  };
}

export function OsmMap({
  latitude,
  longitude,
  height = 220,
  initialZoom = 16,
  style,
}: {
  latitude: number;
  longitude: number;
  height?: number;
  initialZoom?: number;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(initialZoom);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const base = useRef({ x: 0, y: 0 });
  const offsetRef = useRef(offset);
  offsetRef.current = offset;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderGrant: () => {
          base.current = offsetRef.current;
        },
        onPanResponderMove: (_, g) => setOffset({ x: base.current.x + g.dx, y: base.current.y + g.dy }),
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );
  const changeZoom = (delta: number) => {
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + delta));
    if (next === zoom) return;
    // Keep the same spot under the centre while zooming.
    const f = 2 ** (next - zoom);
    setOffset(o => ({ x: o.x * f, y: o.y * f }));
    setZoom(next);
  };

  const pin = project(latitude, longitude, zoom);
  // World pixel at the top-left of the view.
  const left = pin.x - width / 2 - offset.x;
  const top = pin.y - height / 2 - offset.y;
  const n = 2 ** zoom;
  const tiles: { key: string; uri: string; x: number; y: number }[] = [];
  if (width > 0) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
        const wx = ((tx % n) + n) % n;
        tiles.push({
          key: `${zoom}/${tx}/${ty}`,
          uri: `https://tile.openstreetmap.org/${zoom}/${wx}/${ty}.png`,
          x: tx * TILE - left,
          y: ty * TILE - top,
        });
      }
    }
  }
  const pinX = width / 2 + offset.x;
  const pinY = height / 2 + offset.y;
  const moved = offset.x !== 0 || offset.y !== 0 || zoom !== initialZoom;

  return (
    <View
      style={[styles.box, { height, backgroundColor: theme.colors.surfaceAlt }, style]}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      {...pan.panHandlers}
    >
      {tiles.map(t => (
        <Image
          key={t.key}
          source={{ uri: t.uri, headers: TILE_HEADERS, cache: 'force-cache' }}
          style={[styles.tile, { left: t.x, top: t.y }]}
          fadeDuration={0}
        />
      ))}

      {width > 0 ? (
        <View pointerEvents="none" style={[styles.pinWrap, { left: pinX - 9, top: pinY - 9 }]}>
          <View style={[styles.pinHalo, { backgroundColor: `${theme.colors.primary}33` }]} />
          <View style={[styles.pinDot, { backgroundColor: theme.colors.primary }]} />
        </View>
      ) : null}

      <View style={styles.zoomCol}>
        <TouchableOpacity onPress={() => changeZoom(1)} style={[styles.ctrl, { backgroundColor: theme.colors.surface }]} accessibilityLabel="Zoom in">
          <Plus size={16} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={[styles.ctrlDivider, { backgroundColor: theme.colors.border }]} />
        <TouchableOpacity onPress={() => changeZoom(-1)} style={[styles.ctrl, { backgroundColor: theme.colors.surface }]} accessibilityLabel="Zoom out">
          <Minus size={16} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      {moved ? (
        <TouchableOpacity
          onPress={() => {
            setOffset({ x: 0, y: 0 });
            setZoom(initialZoom);
          }}
          style={[styles.recentre, { backgroundColor: theme.colors.surface }]}
          accessibilityLabel="Re-centre"
        >
          <Crosshair size={14} color={theme.colors.text} />
        </TouchableOpacity>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', overflow: 'hidden', borderRadius: 12 },
  tile: { position: 'absolute', width: TILE, height: TILE },
  pinWrap: { position: 'absolute', width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  pinHalo: { position: 'absolute', width: 34, height: 34, borderRadius: 17, left: -8, top: -8 },
  pinDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: '#FFF' },
  zoomCol: { position: 'absolute', left: 8, top: 8, borderRadius: 8, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  ctrl: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  ctrlDivider: { height: StyleSheet.hairlineWidth },
  recentre: { position: 'absolute', right: 8, top: 8, width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
});
