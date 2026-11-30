import React,{useCallback,useState} from 'react';
import {ScrollView,Text,Alert} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {api} from '../api';
import {Btn,Card,ErrorView,Field} from '../components';
import {C} from '../theme';
export default function Configuracion(){
 const [f,setF]=useState({tarifa_envio:'0',recargo_express:'0',velocidad_promedio_kmh:'20'});const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{const d=await api('/configuracion-servicio');setF({tarifa_envio:String(d.tarifa_envio),recargo_express:String(d.recargo_express),velocidad_promedio_kmh:String(d.velocidad_promedio_kmh)});setError('');}catch(e){setError(e.message);}},[]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const guardar=async()=>{setBusy(true);try{await api('/configuracion-servicio','PUT',{tarifa_envio:Number(f.tarifa_envio),recargo_express:Number(f.recargo_express),velocidad_promedio_kmh:Number(f.velocidad_promedio_kmh)});Alert.alert('Configuración guardada','Las tarifas se aplicarán a los nuevos pedidos.');}catch(e){Alert.alert('No se pudo guardar',e.message);}finally{setBusy(false);}};
 if(error)return <ErrorView msg={error} onRetry={load}/>;
 return <ScrollView style={{flex:1,backgroundColor:'#fff'}} contentContainerStyle={{padding:16}}><Text style={{fontSize:20,fontWeight:'800',marginBottom:4}}>Tarifas y servicio</Text><Text style={{color:C.muted,marginBottom:14}}>Configura los cargos que se aplican a los nuevos pedidos y la velocidad usada para estimar la llegada.</Text><Card><Field label="Tarifa de envío (S/)" value={f.tarifa_envio} onChangeText={v=>setF({...f,tarifa_envio:v})} keyboardType="decimal-pad"/><Field label="Recargo de servicio express (S/)" value={f.recargo_express} onChangeText={v=>setF({...f,recargo_express:v})} keyboardType="decimal-pad"/><Field label="Velocidad promedio para ETA (km/h)" value={f.velocidad_promedio_kmh} onChangeText={v=>setF({...f,velocidad_promedio_kmh:v})} keyboardType="decimal-pad"/><Btn title="Guardar configuración" onPress={guardar} loading={busy}/></Card></ScrollView>;
}
