// Utilidades geográficas: límites de Perú y trazado de la ruta por calles

// Caja que encierra a Perú (aproximada). Debe coincidir con la del servidor.
const PERU = { latMin: -18.4, latMax: -0.03, lngMin: -81.4, lngMax: -68.6 };

export const dentroDePeru = (lat, lng) => {
  if (lat == null || lng == null || lat === '' || lng === '') return false;
  const la = Number(lat);
  const ln = Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln)
    && la >= PERU.latMin && la <= PERU.latMax && ln >= PERU.lngMin && ln <= PERU.lngMax;
};

// Devuelve los puntos de la ruta por calles entre las coordenadas dadas
// ([{ latitude, longitude }, ...], en orden). Usa el servicio público de OSRM.
// Si no hay internet o el servicio falla, devuelve una línea recta entre los puntos.
export async function obtenerRuta(puntos) {
  const recta = puntos.map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
  if (puntos.length < 2) return recta;
  const ctrl = new AbortController();
  const limite = setTimeout(() => ctrl.abort(), 8000);
  try {
    const coords = puntos.map((p) => `${p.longitude},${p.latitude}`).join(';');
    const r = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
      { signal: ctrl.signal }
    );
    const d = await r.json();
    const g = d?.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(g) && g.length > 1) return g.map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
  } catch {
    // sin conexión o servicio caído: se usa la línea recta
  } finally {
    clearTimeout(limite);
  }
  return recta;
}
