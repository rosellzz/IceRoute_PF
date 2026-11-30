import React,{useCallback,useState} from 'react';
import {View,Text,FlatList,TouchableOpacity} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {api} from '../api';
import {Card,Empty,ErrorView} from '../components';
import {C} from '../theme';
export default function Notificaciones({navigation}){
 const [rows,setRows]=useState(null);const [error,setError]=useState('');
 const load=useCallback(async()=>{try{setRows(await api('/notificaciones'));setError('');}catch(e){setError(e.message);}},[]);
 useFocusEffect(useCallback(()=>{load();const t=setInterval(load,15000);return()=>clearInterval(t);},[load]));
 const abrir=async(n)=>{try{if(!n.leida)await api(`/notificaciones/${n.id_notificacion}/leida`,'PUT');if(n.id_pedido)navigation.navigate('PedidoDetalle',{id:n.id_pedido});await load();}catch(e){setError(e.message);}};
 if(error&&!rows)return <ErrorView msg={error} onRetry={load}/>;
 return <View style={{flex:1,backgroundColor:'#fff'}}><View style={{padding:16}}><Text style={{fontSize:20,fontWeight:'800'}}>Notificaciones</Text><Text style={{color:C.muted,marginTop:4}}>Avisos sobre asignaciones y cambios de estado de tus pedidos.</Text></View><FlatList data={rows||[]} keyExtractor={n=>String(n.id_notificacion)} contentContainerStyle={{padding:16,paddingTop:0}} ListEmptyComponent={<Empty icon="notifications-outline" text="No tienes notificaciones todavía"/>} renderItem={({item:n})=><TouchableOpacity onPress={()=>abrir(n)} activeOpacity={0.8}><Card style={{marginBottom:9,backgroundColor:n.leida?'#fff':'#F3F0FF',borderWidth:1,borderColor:n.leida?C.border:C.primary}}><View style={{flexDirection:'row',alignItems:'center'}}><Ionicons name={n.leida?'notifications-outline':'notifications'} color={C.primary} size={22}/><View style={{flex:1,marginLeft:10}}><Text style={{fontWeight:'800'}}>{n.titulo}</Text><Text style={{marginTop:3}}>{n.mensaje}</Text><Text style={{color:C.muted,fontSize:11,marginTop:5}}>{String(n.fecha||'').slice(0,16)}</Text></View>{!n.leida&&<View style={{width:8,height:8,borderRadius:4,backgroundColor:C.primary}}/>}</View></Card></TouchableOpacity>}/></View>;
}
