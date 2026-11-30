import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TextInput } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Card, Empty, ErrorView } from '../components';
import { C } from '../theme';

export default function Calificaciones(){
 const [rows,setRows]=useState(null);const [error,setError]=useState('');const [q,setQ]=useState('');
 const load=useCallback(async()=>{try{setRows(await api('/calificaciones'));setError('');}catch(e){setError(e.message);}},[]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 if(error&&!rows)return <ErrorView msg={error} onRetry={load}/>;
 const filtradas=(rows||[]).filter(x=>`${x.id_pedido} ${x.cliente} ${x.comentario||''}`.toLowerCase().includes(q.toLowerCase()));
 return <View style={{flex:1,backgroundColor:'#fff'}}>
  <View style={{padding:16,paddingBottom:8}}><Text style={{fontSize:20,fontWeight:'800',marginBottom:10}}>Calificaciones del servicio</Text><View style={{borderWidth:1,borderColor:C.border,borderRadius:10,paddingHorizontal:10}}><TextInput placeholder="Buscar por pedido o cliente" value={q} onChangeText={setQ} style={{paddingVertical:9}}/></View></View>
  <FlatList data={filtradas} keyExtractor={x=>String(x.id_pedido)} contentContainerStyle={{padding:16,paddingTop:4}} ListEmptyComponent={<Empty icon="star-outline" text="Todavía no hay calificaciones para mostrar"/>} renderItem={({item:x})=><Card style={{marginBottom:10}}><View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{fontWeight:'800'}}>Pedido #{x.id_pedido}</Text><Text style={{color:'#D69E00',fontWeight:'800'}}>{'★'.repeat(x.puntaje)}{'☆'.repeat(5-x.puntaje)}</Text></View><Text style={{marginTop:5}}>{x.cliente}</Text><Text style={{color:C.muted,fontSize:12,marginTop:4}}>{x.fecha?.slice(0,16)||''}</Text>{!!x.comentario&&<Text style={{marginTop:8}}>{x.comentario}</Text>}</Card>}/>
 </View>;
}
