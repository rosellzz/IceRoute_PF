import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Share, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Btn, Card, ErrorView, Field } from '../components';
import { C, soles } from '../theme';

const hoy = () => new Date().toISOString().slice(0,10);
const hace30 = () => new Date(Date.now()-29*86400000).toISOString().slice(0,10);

export default function Reportes() {
  const [desde,setDesde]=useState(hace30()); const [hasta,setHasta]=useState(hoy());
  const [data,setData]=useState(null); const [error,setError]=useState(''); const [loading,setLoading]=useState(false);
  const cargar=useCallback(async()=>{setLoading(true);try{setData(await api(`/reportes?desde=${desde}&hasta=${hasta}`));setError('');}catch(e){setError(e.message);}finally{setLoading(false);}},[desde,hasta]);
  useFocusEffect(useCallback(()=>{cargar();},[cargar]));
  const exportar=async()=>{if(!data?.csv)return;try{await Share.share({title:'Reporte IceRoute',message:data.csv});}catch(e){Alert.alert('No se pudo compartir',e.message);}};
  if(error&&!data)return <ErrorView msg={error} onRetry={cargar}/>;
  const metricas=[
    ['Entregas por período',`${data?.entregas ?? '—'} / ${data?.pedidos ?? '—'}`],
    ['Tiempo promedio de distribución',data?.tiempo_promedio_minutos==null?'Sin datos':`${Math.round(data.tiempo_promedio_minutos)} minutos`],
    ['Entregas dentro del horario',data?.porcentaje_a_tiempo==null?'Sin datos':`${Number(data.porcentaje_a_tiempo).toFixed(1)}%`],
    ['Satisfacción de clientes',data?.satisfaccion_promedio==null?'Sin datos':`${Number(data.satisfaccion_promedio).toFixed(2)} / 5 (${data.calificaciones} calificaciones)`],
  ];
  return <ScrollView style={{flex:1,backgroundColor:'#fff'}} contentContainerStyle={{padding:16,paddingBottom:40}}>
    <Text style={{fontSize:20,fontWeight:'800',marginBottom:4}}>Reportes de gestión</Text>
    <Text style={{color:C.muted,marginBottom:14}}>Indicadores del período seleccionado.</Text>
    <Card style={{marginBottom:14}}>
      <Field label="Desde (AAAA-MM-DD)" value={desde} onChangeText={setDesde} placeholder="2026-01-01"/>
      <Field label="Hasta (AAAA-MM-DD)" value={hasta} onChangeText={setHasta} placeholder="2026-01-31"/>
      <Btn title="Consultar período" onPress={cargar} loading={loading}/>
    </Card>
    {data&&<>
      <Card style={{marginBottom:10}}><Text style={{fontWeight:'700',color:C.muted}}>Ventas entregadas</Text><Text style={{fontSize:27,fontWeight:'800',color:C.primary}}>{soles(data.ventas)}</Text><Text style={{color:C.muted,fontSize:12}}>{data.desde} al {data.hasta}</Text></Card>
      {metricas.map(([label,value])=><Card key={label} style={{marginBottom:10}}><Text style={{color:C.muted,fontSize:12}}>{label}</Text><Text style={{fontSize:20,fontWeight:'800',marginTop:4}}>{value}</Text></Card>)}
      <Btn title="Exportar / compartir reporte" icon="share-outline" variant="outline" onPress={exportar}/>
    </>}
  </ScrollView>;
}
