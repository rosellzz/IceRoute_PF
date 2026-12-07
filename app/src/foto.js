// Foto de confirmación de entrega: abre la cámara y reduce la imagen antes de enviarla
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

const LIMITE_B64 = 850000; // el servidor rechaza fotos de más de ~900 000 caracteres

async function reducir(uri, ancho, calidad) {
  const ctx = ImageManipulator.manipulate(uri);
  if (ancho) ctx.resize({ width: ancho });
  const img = await ctx.renderAsync();
  return img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: calidad, base64: true });
}

// Devuelve { uri, base64 } o null si el repartidor cancela o no hay permiso.
export async function tomarFotoEntrega() {
  const permiso = await ImagePicker.requestCameraPermissionsAsync();
  if (!permiso.granted) {
    Alert.alert('Permiso de cámara', 'Activa el permiso de cámara de IceRoute en los ajustes del teléfono para poder confirmar la entrega con foto.');
    return null;
  }
  let r;
  try {
    r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
  } catch {
    Alert.alert('No se pudo abrir la cámara', 'Este dispositivo no tiene cámara disponible. Prueba desde un teléfono.');
    return null;
  }
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  try {
    let out = await reducir(a.uri, a.width > 800 ? 800 : 0, 0.5);
    if (out.base64.length > LIMITE_B64) out = await reducir(a.uri, 600, 0.3);
    return { uri: out.uri, base64: out.base64 };
  } catch (e) {
    console.warn('Error al procesar la foto de entrega:', e);
    Alert.alert('No se pudo procesar la foto', 'Vuelve a tomarla.\n\nDetalle técnico: ' + (e?.message || String(e)));
    return null;
  }
}
