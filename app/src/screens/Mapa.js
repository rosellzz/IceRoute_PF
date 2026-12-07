import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAuth } from '../auth';
import { Empty, ErrorView } from '../components';
import { C, nroPedido } from '../theme';
import { dentroDePeru, obtenerRuta } from '../geo';

// Un color por repartidor para distinguir sus rutas en el mapa del administrador
const COLORES = ['#1D4ED8', '#DC2626', '#059669', '#D97706', '#7C3AED', '#DB2777', '#0891B2', '#65A30D'];

const estadoSenal = (pos, seg) => {
  if (!pos) return 'aún no inicia';
  if (seg == null || seg < 120) return 'en vivo';
  if (seg < 3600) return `hace ${Math.round(seg / 60)} min`;
  return 'sin señal reciente';
};

export default function Mapa({ navigation }) {
  const { user } = useAuth();
  const [pedidos, setPedidos] = useState(null);
  const [reps, setReps] = useState([]);       // admin: repartidores con su última posición
  const [error, setError] = useState('');
  const [origen, setOrigen] = useState(null); // repartidor: su posición actual (solo dentro de Perú)
  const [trazo, setTrazo] = useState([]);     // repartidor: ruta por calles a seguir
  const [trazos, setTrazos] = useState({});   // admin: ruta por calles de cada repartidor
  const [filtro, setFiltro] = useState(null); // admin: id del repartidor que se quiere ver solo
  const mapa = useRef(null);
  const ruta = user.rol === 'repartidor';
  const esAdmin = user.rol === 'admin';

  const load = useCallback(async () => {
    try {
      // Si falla la posición de los repartidores, el mapa igual muestra los pedidos
      const [lista, r] = await Promise.all([api('/pedidos?vista=activos'), esAdmin ? api('/repartidores').catch(() => null) : null]);
      setPedidos(lista.filter((p) => p.lat && p.lng));
      if (r) setReps(r);
      setError('');
    } catch (e) { setError(e.message); }
  }, [esAdmin]);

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

  // ---------- Repartidor: su propia ruta ----------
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

  // ---------- Administrador: una ruta por repartidor con entregas asignadas ----------
  const grupos = useMemo(() => {
    if (!esAdmin || !pedidos) return [];
    const porRep = new Map();
    pedidos.forEach((p) => {
      if (!p.id_repartidor || !['Asignado', 'En camino'].includes(p.estado)) return;
      if (!porRep.has(p.id_repartidor)) porRep.set(p.id_repartidor, []);
      porRep.get(p.id_repartidor).push(p);
    });
    const ids = [...porRep.keys()].sort((a, b) => a - b);
    return ids.map((id, i) => {
      const ps = porRep.get(id).sort((a, b) => (a.secuencia ?? 999) - (b.secuencia ?? 999) || a.id_pedido - b.id_pedido);
      const r = reps.find((x) => x.id_repartidor === id);
      return {
        id, color: COLORES[i % COLORES.length], nombre: ps[0].repartidor, pedidos: ps,
        pts: ps.map((p) => ({ latitude: +p.lat, longitude: +p.lng })),
        pos: r && r.lat != null ? { latitude: +r.lat, longitude: +r.lng } : null,
        seg: r ? r.hace_seg : null,
      };
    });
  }, [esAdmin, pedidos, reps]);

  // La posición se redondea a ~100 m para no pedir la ruta a cada movimiento
  const claveAdmin = esAdmin ? JSON.stringify(grupos.map((g) => [g.id, g.pos && [g.pos.latitude.toFixed(3), g.pos.longitude.toFixed(3)], g.pts.map((x) => [x.latitude, x.longitude])])) : '';
  useEffect(() => {
    if (!esAdmin) return;
    let vivo = true;
    Promise.all(grupos.map(async (g) => [g.id, await obtenerRuta([...(g.pos ? [g.pos] : []), ...g.pts])]))
      .then((r) => { if (vivo) setTrazos(Object.fromEntries(r)); });
    return () => { vivo = false; };
  }, [claveAdmin, esAdmin]);

  const visibles = esAdmin ? grupos.filter((g) => filtro == null || g.id === filtro) : [];
  const puntosVista = esAdmin
    ? (filtro == null ? [...pts, ...grupos.filter((g) => g.pos).map((g) => g.pos)] : visibles.flatMap((g) => [...g.pts, ...(g.pos ? [g.pos] : [])]))
    : [...(origen ? [origen] : []), ...pts];

  // Al elegir un repartidor (o volver a "todos") el mapa se reencuadra
  useEffect(() => {
    if (esAdmin && puntosVista.length > 1) mapa.current?.fitToCoordinates(puntosVista, { edgePadding: { top: 80, right: 60, bottom: 260, left: 60 }, animated: true });
  }, [filtro]);

  if (error && !pedidos) return <ErrorView msg={error} onRetry={load} />;
  if (!pedidos) return <Text style={{ padding: 24, color: C.muted }}>Cargando mapa...</Text>;
  if (!pedidos.length) return <Empty icon="map-outline" text="No hay entregas con ubicación para mostrar en el mapa" />;

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapa} style={{ flex: 1 }} showsUserLocation={ruta}
        initialRegion={{ ...pts[0], latitudeDelta: 0.05, longitudeDelta: 0.05 }}
        onMapReady={() => puntosVista.length > 1 && mapa.current?.fitToCoordinates(puntosVista, { edgePadding: { top: 80, right: 60, bottom: esAdmin ? 260 : 160, left: 60 } })}>
        {pedidos.map((p, i) => {
          const g = esAdmin ? grupos.find((x) => x.id === p.id_repartidor) : null;
          if (esAdmin && filtro != null && (!g || g.id !== filtro)) return null;
          return (
            <Marker key={p.id_pedido + (g ? '-' + g.color : '')} coordinate={pts[i]}
              title={`${(ruta || g) && p.secuencia ? 'Parada ' + p.secuencia + ' · ' : ''}Pedido ${nroPedido(p.id_pedido)}`}
              description={g ? `${g.nombre} · ${p.direccion_entrega}` : p.direccion_entrega}
              pinColor={g ? g.color : p.estado === 'En camino' ? 'green' : C.primary}
              onCalloutPress={() => navigation.navigate('PedidoDetalle', { id: p.id_pedido })} />
          );
        })}
        {ruta && trazo.length > 1 && <Polyline coordinates={trazo} strokeColor={C.primary} strokeWidth={5} />}
        {visibles.map((g) => (trazos[g.id]?.length > 1) && <Polyline key={'l' + g.id} coordinates={trazos[g.id]} strokeColor={g.color} strokeWidth={5} />)}
        {visibles.filter((g) => g.pos).map((g) => (
          <Marker key={'r' + g.id} coordinate={g.pos} title={g.nombre} description={estadoSenal(g.pos, g.seg)} anchor={{ x: 0.5, y: 0.5 }} zIndex={10}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: g.color, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="bicycle" size={19} color="#fff" />
            </View>
          </Marker>
        ))}
      </MapView>

      <View style={{ position: 'absolute', bottom: 12, left: 12, right: 12, backgroundColor: '#fff', borderRadius: 14, padding: 12, elevation: 4 }}>
        {esAdmin ? (
          <>
            <Text style={{ fontWeight: '800' }}>Repartidores en ruta ({grupos.length})</Text>
            {grupos.length === 0 ? (
              <Text style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>Ningún repartidor tiene entregas asignadas por ahora. Los puntos del mapa son pedidos pendientes.</Text>
            ) : (
              <>
                <Text style={{ color: C.muted, fontSize: 12, marginBottom: 4 }}>Toca un repartidor para ver solo su ruta; vuelve a tocarlo para ver todos.</Text>
                <ScrollView style={{ maxHeight: 130 }}>
                  {grupos.map((g) => (
                    <TouchableOpacity key={g.id} onPress={() => setFiltro(filtro === g.id ? null : g.id)} activeOpacity={0.7}
                      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, opacity: filtro == null || filtro === g.id ? 1 : 0.4 }}>
                      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: g.color, marginRight: 10 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700' }}>{g.nombre}</Text>
                        <Text style={{ color: C.muted, fontSize: 12 }}>{g.pedidos.length} entrega(s) · {estadoSenal(g.pos, g.seg)}</Text>
                      </View>
                      {filtro === g.id && <Ionicons name="eye" size={18} color={C.primary} />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </>
        ) : (
          <>
            <Text style={{ fontWeight: '800' }}>{pedidos.length} entrega(s) en el mapa</Text>
            <Text style={{ color: C.muted, fontSize: 12 }}>
              {ruta ? 'La línea muestra el recorrido a seguir. ' : ''}Toca un marcador y luego su globo para ver el detalle. Verde = en camino.
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
