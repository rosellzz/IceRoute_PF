import React, {useCallback,useState} from 'react';
import {View,Text,FlatList,Switch,Alert} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {api} from '../api';
import {Card,ErrorView} from '../components';
import {C} from '../theme';
export default function Cobertura(){
 const [zonas,setZonas]=useState(null);const [error,setError]=useState('');
 const load=useCallback(async()=>{try{setZonas(await api('/distritos'));setError('');}catch(e){setError(e.message);}},[]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 const cambiar=async(z,v)=>{try{await api(`/distritos/${z.id_distrito}/cobertura`,'PUT',{activa:v});setZonas(old=>old.map(x=>x.id_distrito===z.id_distrito?{...x,cobertura_activa:v?1:0}:x));}catch(e){Alert.alert('No se pudo actualizar',e.message);}};
 if(error&&!zonas)return <ErrorView msg={error} onRetry={load}/>;
 return <View style={{flex:1,backgroundColor:'#fff'}}><View style={{padding:16}}><Text style={{fontSize:20,fontWeight:'800'}}>Zonas de cobertura</Text><Text style={{color:C.muted,marginTop:4}}>Los distritos activos estarán disponibles al registrar un pedido.</Text></View><FlatList data={zonas||[]} keyExtractor={z=>String(z.id_distrito)} contentContainerStyle={{paddingHorizontal:16}} renderItem={({item:z})=><Card style={{marginBottom:9}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><View style={{flex:1}}><Text style={{fontWeight:'700'}}>{z.nombre_distrito}</Text><Text style={{color:C.muted,fontSize:12}}>{z.cobertura_activa?'Dentro de cobertura':'Fuera de cobertura'}</Text></View><Switch value={!!z.cobertura_activa} onValueChange={v=>cambiar(z,v)} trackColor={{true:C.primary}}/></View></Card>}/></View>;
}
