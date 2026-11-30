import React,{useCallback,useState} from 'react';
import {View,Text,FlatList,Switch,Alert} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {api} from '../api';
import {Card,Empty,ErrorView} from '../components';
import {C} from '../theme';
export default function Recurrentes(){
 const [rows,setRows]=useState(null);const [error,setError]=useState('');
 const load=useCallback(async()=>{try{setRows(await api('/pedidos-recurrentes'));setError('');}catch(e){setError(e.message);}},[]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const cambiar=async(r,v)=>{try{await api(`/pedidos-recurrentes/${r.id_recurrente}/activo`,'PUT',{activo:v});setRows(old=>old.map(x=>x.id_recurrente===r.id_recurrente?{...x,activo:v?1:0}:x));}catch(e){Alert.alert('No se pudo actualizar',e.message);}};
 if(error&&!rows)return <ErrorView msg={error} onRetry={load}/>;
 return <View style={{flex:1,backgroundColor:'#fff'}}><View style={{padding:16}}><Text style={{fontSize:20,fontWeight:'800'}}>Pedidos recurrentes</Text><Text style={{color:C.muted,marginTop:4}}>El sistema genera el pedido cuando llega la fecha programada, según la disponibilidad de stock y cupos.</Text></View><FlatList data={rows||[]} keyExtractor={r=>String(r.id_recurrente)} contentContainerStyle={{padding:16,paddingTop:0}} ListEmptyComponent={<Empty icon="repeat" text="No tienes programaciones recurrentes"/>} renderItem={({item:r})=><Card style={{marginBottom:10}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><View style={{flex:1}}><Text style={{fontWeight:'800'}}>{r.cliente||'Mi programación'}</Text><Text style={{marginTop:3}}>{r.frecuencia} · Próximo: {String(r.fecha_proxima).slice(0,10)}</Text><Text style={{color:C.muted,fontSize:12}}>{r.hora_entrega} · {r.direccion}</Text>{!!r.ultimo_error&&<Text style={{color:C.error,fontSize:12,marginTop:5}}>Último intento: {r.ultimo_error}</Text>}</View><Switch value={!!r.activo} onValueChange={v=>cambiar(r,v)} trackColor={{true:C.primary}}/></View></Card>}/></View>;
}
