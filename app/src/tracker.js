// Envía el GPS del repartidor al servidor mientras tenga entregas "En camino"
import * as Location from 'expo-location';
import { Alert } from 'react-native';
import { api } from './api';
import { dentroDePeru } from './geo';

let sub = null;
let iniciando = false;
let avisado = false;

export async function startTracking() {
  if (sub || iniciando) return;
  iniciando = true;
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
      (p) => {
        const { latitude: lat, longitude: lng } = p.coords;
        if (!dentroDePeru(lat, lng)) {
          if (!avisado) { avisado = true; Alert.alert('Ubicación fuera de Perú', 'Tu ubicación está fuera de Perú y no se compartirá. Solo se pueden realizar entregas dentro del país.'); }
          return;
        }
        avisado = false;
        api('/ubicacion', 'POST', { lat, lng }).catch(() => {});
      }
    );
  } finally { iniciando = false; }
}
export function stopTracking() {
  if (sub) { sub.remove(); sub = null; }
  avisado = false;
}
