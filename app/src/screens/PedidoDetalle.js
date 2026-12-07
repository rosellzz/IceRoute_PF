import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Alert, Linking, TouchableOpacity, Image } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAuth } from '../auth';
import { Badge, Btn, Chip, Field, Row, Section, Sheet, ErrorView } from '../components';
import { C, soles, nroPedido, fechaCorta } from '../theme';
import { dentroDePeru, obtenerRuta } from '../geo';
import { tomarFotoEntrega } from '../foto';

export default function PedidoDetalle({ route }) {
  const { id } = route.params;
  const { user } = useAuth();
  const rol = user.rol;
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(null); // asignar | cancelar | entregar | incidencia | editar | reprogramar
  const [catalogo,setCatalogo] = useState([]);
  const [editCant,setEditCant] = useState({});
  const [fechaNueva,setFechaNueva] = useState('');
  const [horaNueva,setHoraNueva] = useState('');
  const [reps, setReps] = useState([]);
  const [t1, setT1] = useState('');
  const [t2, setT2] = useState('');
  const [formErr, setFormErr] = useState('');
  const [stars, setStars] = useState(0);
  const [miPos, setMiPos] = useState(null);
  const [trazo, setTrazo] = useState([]);
  const mapaRef = useRef(null);
  const [foto, setFoto] = useState(null);         // foto recién tomada por el repartidor { uri, base64 }
  const [fotoErr, setFotoErr] = useState('');
  const [fotoGuardada, setFotoGuardada] = useState(null); // foto de la entrega ya confirmada (base64)

  const load = useCallback(async () => {
    try { setP(await api('/pedidos/' + id)); setError(''); } catch (e) { setError(e.message); }
  }, [id]);

  useFocusEffect(useCallback(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]));

  // Posición del repartidor desde su propio GPS (solo si está dentro de Perú)
  useEffect(() => {
    if (rol !== 'repartidor') return;
    let vivo = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const pos = await Location.getCurrentPositionAsync({});
        if (vivo && dentroDePeru(pos.coords.latitude, pos.coords.longitude)) setMiPos({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      } catch {}
    })();
    return () => { vivo = false; };
  }, [rol]);

  // Ruta por calles desde el repartidor hasta el destino
  const origenRuta = rol === 'repartidor' ? miPos : (p?.ubicacion ? { latitude: +p.ubicacion.lat, longitude: +p.ubicacion.lng } : null);
  const rutaVisible = !!p?.lat && !!p?.lng && !!origenRuta && ['Asignado', 'En camino'].includes(p?.estado);
  const claveRuta = rutaVisible ? [origenRuta.latitude.toFixed(4), origenRuta.longitude.toFixed(4), p.lat, p.lng].join('|') : '';
  useEffect(() => {
    if (!claveRuta) { setTrazo([]); return; }
    let vivo = true;
    obtenerRuta([origenRuta, { latitude: +p.lat, longitude: +p.lng }]).then((t) => {
      if (!vivo) return;
      setTrazo(t);
      setTimeout(() => mapaRef.current?.fitToCoordinates(t, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true }), 300);
    });
    return () => { vivo = false; };
  }, [claveRuta]);

  // Foto de la entrega confirmada (se pide aparte, una sola vez)
  useEffect(() => {
    if (p?.estado !== 'Entregado') { setFotoGuardada(null); return; }
    let vivo = true;
    api(`/pedidos/${id}/foto`).then((d) => { if (vivo) setFotoGuardada(d.foto); }).catch(() => {});
    return () => { vivo = false; };
  }, [id, p?.estado]);

  const cerrar = () => { setSheet(null); setT1(''); setT2(''); setFormErr(''); setFotoErr(''); setFoto(null); };

  // "Confirmar entrega" abre el formulario (receptor, observación y foto).
  // La foto es un paso dentro del formulario: si la cámara falla, el repartidor no pierde lo que escribió.
  const tomarFoto = async () => {
    setSheet(null); // no se limpia t1/t2: se conserva lo escrito
    await new Promise((r) => setTimeout(r, 400)); // deja cerrar el formulario antes de abrir la cámara
    const f = await tomarFotoEntrega();
    if (f) { setFoto(f); setFotoErr(''); }
    setSheet('entregar');
  };
  const confirmarEntrega = () => {
    if (!t1.trim()) { setFormErr('Escribe el nombre de quien recibe*'); return; }
    if (!foto) { setFormErr(''); setFotoErr('Toma la foto de la entrega para confirmar*'); return; }
    ejecutar(() => api(`/pedidos/${id}/entregar`, 'PUT', { receptor: t1, observacion: t2, foto: foto.base64 }), 'Entrega confirmada');
  };

  const ejecutar = async (fn, ok) => {
    setBusy(true);
    try { await fn(); cerrar(); await load(); if (ok) Alert.alert(ok); }
    catch (e) { sheet ? setFormErr(e.message) : Alert.alert('Aviso', e.message); load(); }
    setBusy(false);
  };

  const abrirEditar = async () => { setSheet('editar'); setFormErr(''); try { const c=await api('/catalogo'); setCatalogo(c.tipos); const init={}; (p.items||[]).forEach(x=>{init[x.id_tipo_hielo]=Number(x.cantidad);}); setEditCant(init); } catch(e){setFormErr(e.message);} };
  const abrirReprogramar = async () => { try { const c=await api('/catalogo'); setHoraNueva(c.bloques[0]); setFechaNueva(p.fecha_entrega); setSheet('reprogramar'); setFormErr(''); } catch(e){Alert.alert('No se pudo cargar',e.message);} };
  const guardarProductos = () => ejecutar(()=>api(`/pedidos/${id}/productos`,'PUT',{items:catalogo.filter(x=>(editCant[x.id_tipo_hielo]||0)>0).map(x=>({id_tipo_hielo:x.id_tipo_hielo,cantidad:Number(editCant[x.id_tipo_hielo])}))}),'Productos del pedido actualizados');
  const guardarReprogramacion = () => ejecutar(()=>api(`/pedidos/${id}/reprogramar`,'PUT',{fecha:fechaNueva,hora:horaNueva}),'Entrega reprogramada correctamente');

  const abrirAsignar = async () => {
    setSheet('asignar'); setFormErr('');
    try { setReps(await api('/repartidores')); } catch (e) { setFormErr(e.message); }
  };

  const cancelarCliente = () => Alert.alert('Cancelar pedido', '¿Seguro que quieres cancelar este pedido?', [
    { text: 'No, volver', style: 'cancel' },
    { text: 'Sí, cancelar', style: 'destructive', onPress: () => ejecutar(() => api(`/pedidos/${id}/cancelar`, 'PUT', {}), 'Tu pedido fue cancelado') },
  ]);

  if (error && !p) return <ErrorView msg={error} onRetry={load} />;
  if (!p) return <Text style={{ padding: 24, color: C.muted }}>Cargando...</Text>;

  const e = p.estado;
  const tel = (n) => n && <Ionicons name="call" size={18} color={C.primary} onPress={() => Linking.openURL('tel:' + n)} />;

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <Text style={{ fontSize: 22, fontWeight: '800' }}>Pedido {nroPedido(p.id_pedido)}</Text>
          <Badge estado={e} />
        </View>

        {e === 'Cancelado' && (
          <View style={{ backgroundColor: '#FEE4E2', padding: 12, borderRadius: 12, marginBottom: 14 }}>
            <Text style={{ color: C.error, fontWeight: '800' }}>
              {rol === 'repartidor' ? 'Este pedido fue cancelado. Ya no debes entregarlo.' : 'Este pedido fue cancelado'}
            </Text>
            {!!p.motivo_cancelacion && <Text style={{ color: C.error }}>Motivo: {p.motivo_cancelacion}</Text>}
          </View>
        )}
        {e === 'En camino' && rol === 'cliente' && (
          <View style={{ backgroundColor: '#CCFBEF', padding: 12, borderRadius: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="bicycle" size={22} color="#0E9384" />
            <Text style={{ color: '#0E9384', fontWeight: '700', marginLeft: 8, flex: 1 }}>Tu pedido va en camino. Puedes seguirlo en el mapa.</Text>
          </View>
        )}
        {e === 'Pendiente' && rol === 'cliente' && (
          <Text style={{ color: C.muted, marginBottom: 14 }}>Tu pedido está en espera. Pronto se asignará un repartidor.</Text>
        )}

        {!!p.lat && !!p.lng && (
          <View style={{ height: 210, borderRadius: 14, overflow: 'hidden', marginBottom: 16 }}>
            <MapView ref={mapaRef} style={{ flex: 1 }} initialRegion={{ latitude: +p.lat, longitude: +p.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}>
              {trazo.length > 1 && <Polyline coordinates={trazo} strokeColor={C.primary} strokeWidth={5} />}
              <Marker coordinate={{ latitude: +p.lat, longitude: +p.lng }} title="Destino" pinColor="green" />
              {p.ubicacion && <Marker coordinate={{ latitude: +p.ubicacion.lat, longitude: +p.ubicacion.lng }} title="Repartidor" pinColor={C.primary} />}
            </MapView>
          </View>
        )}

        <Section title="Entrega">
          <Row label="Dirección" value={p.direccion_entrega} />
          {!!p.distrito && <Row label="Distrito" value={p.distrito} />}
          {!!p.referencia && <Row label="Referencia" value={p.referencia} />}
          <Row label="Fecha" value={fechaCorta(p.fecha_entrega)} />
          <Row label="Horario" value={p.hora_entrega} />
        </Section>

        {rol !== 'cliente' && (
          <Section title="Cliente">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View><Text style={{ fontWeight: '700' }}>{p.cliente}</Text><Text style={{ color: C.muted }}>{p.cliente_telefono}</Text></View>
              {tel(p.cliente_telefono)}
            </View>
          </Section>
        )}

        {rol !== 'repartidor' && !!p.repartidor && (
          <Section title="Repartidor">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View><Text style={{ fontWeight: '700' }}>{p.repartidor}</Text><Text style={{ color: C.muted }}>{p.repartidor_telefono}</Text></View>
              {rol === 'cliente' && e === 'En camino' && tel(p.repartidor_telefono)}
            </View>
          </Section>
        )}

        <Section title="Productos">
          {p.items.map((i) => (
            <View key={i.num_linea} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
              <Text>{Number(i.cantidad)} × {i.descripcion}</Text>
              <Text style={{ fontWeight: '600' }}>{soles(i.cantidad * i.precio_unitario)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: C.border, marginVertical: 6 }} />
          <Row label="Total" value={soles(p.total)} color={C.primary} />
        </Section>

        {(e === 'Entregado' || e === 'No entregado') && (
          <Section title={e === 'Entregado' ? 'Entrega confirmada' : 'Entrega no realizada'}>
            {e === 'Entregado' && <Row label="Recibió" value={p.receptor} />}
            {e === 'Entregado' && <Row label="Fecha y hora" value={p.fecha_hora_entrega} />}
            {!!p.obs_entrega && <Row label="Observación" value={p.obs_entrega} />}
            {!!p.id_factura && <Row label="Comprobante" value={p.id_factura} />}
            {e === 'Entregado' && !!fotoGuardada && (
              <View style={{ marginTop: 10 }}>
                <Text style={{ color: C.muted, marginBottom: 6 }}>Foto de la entrega</Text>
                <Image source={{ uri: 'data:image/jpeg;base64,' + fotoGuardada }} style={{ width: '100%', height: 260, borderRadius: 12, backgroundColor: C.card }} resizeMode="cover" />
              </View>
            )}
          </Section>
        )}

        {/* ---------- Usuario ---------- */}
        {rol === 'cliente' && ['Pendiente', 'Asignado'].includes(e) && <Btn title="Cancelar pedido" variant="danger" onPress={cancelarCliente} loading={busy} />}
        {rol === 'cliente' && e === 'Entregado' && (p.puntaje ? (
          <Text style={{ textAlign: 'center', fontWeight: '700' }}>Tu calificación: {'★'.repeat(p.puntaje)}{'☆'.repeat(5 - p.puntaje)}</Text>
        ) : (
          <Section title="Califica el servicio">
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 10 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setStars(n)}>
                  <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={36} color="#F5B301" />
                </TouchableOpacity>
              ))}
            </View>
            <Btn title="Enviar calificación" onPress={() => stars ? ejecutar(() => api(`/pedidos/${id}/calificar`, 'POST', { puntaje: stars }), '¡Gracias por tu calificación!') : Alert.alert('Selecciona una puntuación')} />
          </Section>
        ))}

        {/* ---------- Administrador ---------- */}
        {rol === 'admin' && ['Pendiente', 'Asignado'].includes(e) && (
          <Btn title={e === 'Pendiente' ? 'Asignar repartidor' : 'Reasignar repartidor'} icon="person-add" onPress={abrirAsignar} style={{ marginBottom: 10 }} />
        )}
        {rol === 'admin' && ['Pendiente','Asignado'].includes(e) && <Btn title="Modificar productos y cantidades" variant="outline" onPress={abrirEditar} style={{marginBottom:10}} />}
        {['cliente','admin'].includes(rol) && ['Pendiente','Asignado','No entregado'].includes(e) && <Btn title="Reprogramar fecha y horario" variant="outline" onPress={abrirReprogramar} style={{marginBottom:10}} />}
        {rol === 'admin' && ['Pendiente', 'Asignado', 'En camino'].includes(e) && (
          <Btn title="Cancelar pedido" variant="danger" onPress={() => setSheet('cancelar')} />
        )}

        {/* ---------- Repartidor ---------- */}
        {rol === 'repartidor' && e === 'Asignado' && (
          <Btn title="Iniciar entrega" icon="navigate" onPress={() => ejecutar(() => api(`/pedidos/${id}/iniciar`, 'PUT'), 'Entrega iniciada. Tu ubicación se compartirá con el cliente.')} loading={busy} />
        )}
        {rol === 'repartidor' && e === 'En camino' && (
          <>
            <Btn title="Confirmar entrega" variant="ok" icon="checkmark-circle" onPress={() => { setFormErr(''); setFotoErr(''); setSheet('entregar'); }} style={{ marginBottom: 10 }} />
            <Btn title="No se pudo entregar" variant="outline" onPress={() => setSheet('incidencia')} />
          </>
        )}
      </ScrollView>

      <Sheet visible={sheet === 'asignar'} onClose={cerrar} title="Elige un repartidor">
        {!!formErr && <Text style={{ color: C.error, marginBottom: 8 }}>{formErr}</Text>}
        {reps.length === 0 && !formErr && <Text style={{ color: C.muted }}>No hay repartidores disponibles. Crea uno en la pestaña Usuarios.</Text>}
        {reps.map((r) => (
          <TouchableOpacity key={r.id_repartidor} disabled={!r.disponible}
            onPress={() => ejecutar(() => api(`/pedidos/${id}/${e === 'Pendiente' ? 'asignar' : 'reasignar'}`, 'PUT', { id_repartidor: r.id_repartidor }), e === 'Pendiente' ? 'Pedido asignado' : 'Pedido reasignado')}
            style={{ backgroundColor: C.card, borderRadius: 12, padding: 14, marginBottom: 8, opacity: r.disponible ? 1 : 0.5 }}>
            <Text style={{ fontWeight: '700' }}>{r.nombres}</Text>
            <Text style={{ color: C.muted }}>{r.disponible ? `Disponible · ${r.activos} entrega(s) activa(s)` : 'No disponible'}</Text>
          </TouchableOpacity>
        ))}
      </Sheet>

      <Sheet visible={sheet === 'editar'} onClose={cerrar} title="Modificar productos">
        {!!formErr && <Text style={{color:C.error,marginBottom:8}}>{formErr}</Text>}
        {catalogo.map(x=><View key={x.id_tipo_hielo} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:7}}><View style={{flex:1}}><Text style={{fontWeight:'700'}}>{x.descripcion}</Text><Text style={{color:C.muted,fontSize:12}}>Stock disponible: {Number(x.stock)}</Text></View><Field value={String(editCant[x.id_tipo_hielo]||0)} onChangeText={v=>setEditCant({...editCant,[x.id_tipo_hielo]:Math.max(0,Math.min(500,parseInt(v.replace(/\D/g,''),10)||0))})} keyboardType="number-pad"/></View>)}
        <Btn title="Guardar productos" onPress={guardarProductos} loading={busy}/>
      </Sheet>
      <Sheet visible={sheet === 'reprogramar'} onClose={cerrar} title="Reprogramar entrega">
        <Field label="Nueva fecha (AAAA-MM-DD)" value={fechaNueva} onChangeText={setFechaNueva} placeholder="2026-11-20"/>
        <Text style={{fontWeight:'700',marginBottom:8}}>Horario</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}>{['08:00-10:00','10:00-12:00','14:00-16:00','16:00-18:00'].map(b=><Chip key={b} label={b} active={horaNueva===b} onPress={()=>setHoraNueva(b)}/>)}</View>
        {!!formErr&&<Text style={{color:C.error,marginVertical:8}}>{formErr}</Text>}
        <Btn title="Confirmar reprogramación" onPress={guardarReprogramacion} loading={busy}/>
      </Sheet>
      <Sheet visible={sheet === 'cancelar'} onClose={cerrar} title="Cancelar pedido">
        <Field label="Motivo de la cancelación" value={t1} onChangeText={setT1} multiline error={formErr} placeholder="Ej: el cliente no contesta" />
        <Btn title="Confirmar cancelación" variant="danger" loading={busy}
          onPress={() => t1.trim() ? ejecutar(() => api(`/pedidos/${id}/cancelar`, 'PUT', { motivo: t1 }), 'Pedido cancelado') : setFormErr('Escribe el motivo de la cancelación*')} />
      </Sheet>

      <Sheet visible={sheet === 'entregar'} onClose={cerrar} title="Confirmar entrega">
        <Field label="¿Quién recibió el pedido?" value={t1} onChangeText={setT1} error={formErr} placeholder="Nombre del receptor" />
        <Field label="Observación (opcional)" value={t2} onChangeText={setT2} placeholder="Recepción conforme" />
        {!!foto && <Image source={{ uri: foto.uri }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 8 }} resizeMode="cover" />}
        <Btn title={foto ? 'Volver a tomar la foto' : 'Tomar foto de la entrega'} variant="outline" icon="camera" onPress={tomarFoto} style={{ marginBottom: fotoErr ? 4 : 12 }} />
        {!!fotoErr && <Text style={{ color: C.error, marginBottom: 12 }}>{fotoErr}</Text>}
        <Btn title="Confirmar entrega" variant="ok" loading={busy} onPress={confirmarEntrega} />
      </Sheet>

      <Sheet visible={sheet === 'incidencia'} onClose={cerrar} title="Entrega no realizada">
        <Field label="¿Qué ocurrió?" value={t1} onChangeText={setT1} multiline error={formErr} placeholder="Ej: cliente no disponible" />
        <Btn title="Registrar incidencia" variant="danger" loading={busy}
          onPress={() => t1.trim() ? ejecutar(() => api(`/pedidos/${id}/incidencia`, 'PUT', { observacion: t1 }), 'Incidencia registrada') : setFormErr('Describe qué ocurrió*')} />
      </Sheet>
    </View>
  );
}
