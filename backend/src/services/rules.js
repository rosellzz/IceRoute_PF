function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function isValidBlock(value, blocks) {
  return typeof value === 'string' && Array.isArray(blocks) && blocks.includes(value);
}

function haversineKm(a, b) {
  if (!a || !b || !Number.isFinite(Number(a.lat)) || !Number.isFinite(Number(a.lng)) || !Number.isFinite(Number(b.lat)) || !Number.isFinite(Number(b.lng))) return null;
  const rad = (x) => x * Math.PI / 180;
  const dLat = rad(Number(b.lat) - Number(a.lat));
  const dLng = rad(Number(b.lng) - Number(a.lng));
  const v = Math.sin(dLat / 2) ** 2 + Math.cos(rad(Number(a.lat))) * Math.cos(rad(Number(b.lat))) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(1 - v));
}

// Caja que encierra a Perú (aproximada): descarta Argentina, Chile sur, Brasil este, etc.
const PERU_BOUNDS = { latMin: -18.4, latMax: -0.03, lngMin: -81.4, lngMax: -68.6 };

function isInsidePeru(lat, lng) {
  if (lat === null || lat === undefined || lat === '' || lng === null || lng === undefined || lng === '') return false;
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return false;
  return la >= PERU_BOUNDS.latMin && la <= PERU_BOUNDS.latMax && ln >= PERU_BOUNDS.lngMin && ln <= PERU_BOUNDS.lngMax;
}

function estimateEtaMinutes(distanceKm, averageSpeedKmh) {
  const distance = Number(distanceKm);
  const speed = Number(averageSpeedKmh);
  if (!Number.isFinite(distance) || distance < 0 || !Number.isFinite(speed) || speed <= 0) return null;
  return Math.ceil(distance / speed * 60);
}

function nextRecurringDate(dateValue, frequency) {
  const d = new Date(String(dateValue).slice(0, 10) + 'T12:00:00');
  if (Number.isNaN(d.getTime())) throw new Error('Fecha recurrente no válida');
  if (frequency === 'SEMANAL') d.setDate(d.getDate() + 7);
  else if (frequency === 'QUINCENAL') d.setDate(d.getDate() + 14);
  else if (frequency === 'MENSUAL') {
    const day = d.getDate();
    const targetMonth = d.getMonth() + 1;
    d.setDate(1);
    d.setMonth(targetMonth);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  } else throw new Error('Frecuencia no válida');
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Foto de confirmación de entrega: JPEG en base64 (la app la reduce antes de enviarla)
const MAX_FOTO_B64 = 900000;
function isValidDeliveryPhoto(b64) {
  return typeof b64 === 'string' && b64.length > 100 && b64.length <= MAX_FOTO_B64
    && b64.startsWith('/9j/') && /^[A-Za-z0-9+/]+={0,2}$/.test(b64);
}

module.exports = { isValidDate, isValidBlock, haversineKm, estimateEtaMinutes, nextRecurringDate, isInsidePeru, isValidDeliveryPhoto };
