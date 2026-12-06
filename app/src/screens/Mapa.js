import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { api } from '../api';
import { useAuth } from '../auth';
import { Empty, ErrorView } from '../components';
import { C, nroPedido } from '../theme';
import { dentroDePeru, obtenerRuta } from '../geo';

export default function Mapa({ navigation }) {
  const { user } = useAuth();
  const [pedidos, setPedidos] = useState(null);
  const [error, setError] = useState('');
  const [origen, setOrigen] = useState(null); // posición actual del repartidor (solo dentro de Perú)
  const [trazo, setTrazo] = useState([]);     // ruta por calles a seguir
  const mapa = useRef(null);
  const ruta = user.rol === 'repartidor';

  const load = useCallback(async () => {
    try {
      const d = (await api('/pedidos?vista=activos')).filter((p) => p.lat && p.lng);
      setPedidos(d); setError('');
    } catch (e) { setError(e.message); }
  }, []);

  useFocusEffect(useCallback(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]));

  // El repartidor parte desde su GPS actual (se ignora si está fuera de Perú)
  useFocusEffect(useCallback(() => {
    if (!ruta) return;
    let vivo = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const pos = await Location.getCurrentPositionAsync({});
        if (vivo && dentroDePeru(pos.coords.latitude, pos.coords.longitude)) setOrigen({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      } catch {}
    })();
    return () => { vivo = false; };
  }, [ruta]));

  const pts = useMemo(() => (pedidos || []).map((p) => ({ latitude: +p.lat, longitude: +p.lng })), [pedidos]);
  // Paradas en el orden de la ruta (por secuencia)
  const paradas = useMemo(
    () => (pedidos || []).map((p, i) => ({ s: p.secuencia ?? 999, pt: pts[i] })).sort((a, b) => a.s - b.s).map((x) => x.pt),
    [pedidos, pts]
  );

  // Se recalcula solo si cambian el origen o las paradas (no en cada refresco de 10 s)
  const clave = JSON.stringify([origen && [origen.latitude.toFixed(4), origen.longitude.toFixed(4)], paradas.map((x) => [x.latitude, x.longitude])]);
  useEffect(() => {
    if (!ruta || !paradas.length) { setTrazo([]); return; }
    let vivo = true;
    obtenerRuta([...(origen ? [origen] : []), ...paradas]).then((t) => { if (vivo) setTrazo(t); });
    return () => { vivo = false; };
  }, [clave, ruta]);

  if (error && !pedidos) return <ErrorView msg={error} onRetry={load} />;
  if (!pedidos) return <Text style={{ padding: 24, color: C.muted }}>Cargando mapa...</Text>;
  if (!pedidos.length) return <Empty icon="map-outline" text="No hay entregas con ubicación para mostrar en el mapa" />;

  const aEncuadrar = [...(origen ? [origen] : []), ...pts];

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapa} style={{ flex: 1 }} showsUserLocation={ruta}
        initialRegion={{ ...pts[0], latitudeDelta: 0.05, longitudeDelta: 0.05 }}
        onMapReady={() => aEncuadrar.length > 1 && mapa.current?.fitToCoordinates(aEncuadrar, { edgePadding: { top: 80, right: 60, bottom: 160, left: 60 } })}>
        {pedidos.map((p, i) => (
          <Marker key={p.id_pedido} coordinate={pts[i]} title={`${ruta && p.secuencia ? 'Parada ' + p.secuencia + ' · ' : ''}Pedido ${nroPedido(p.id_pedido)}`}
            description={p.direccion_entrega} pinColor={p.estado === 'En camino' ? 'green' : C.primary} onCalloutPress={() => navigation.navigate('PedidoDetalle', { id: p.id_pedido })} />
        ))}
        {ruta && trazo.length > 1 && <Polyline coordinates={trazo} strokeColor={C.primary} strokeWidth={5} />}
      </MapView>
      <View style={{ position: 'absolute', bottom: 12, left: 12, right: 12, backgroundColor: '#fff', borderRadius: 14, padding: 12, elevation: 4 }}>
        <Text style={{ fontWeight: '800' }}>{pedidos.length} entrega(s) en el mapa</Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>
          {ruta ? 'La línea muestra el recorrido a seguir. ' : ''}Toca un marcador y luego su globo para ver el detalle. Verde = en camino.
        </Text>
      </View>
    </View>
  );
}
