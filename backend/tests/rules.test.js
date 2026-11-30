const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidDate, isValidBlock, haversineKm, estimateEtaMinutes, nextRecurringDate } = require('../src/services/rules');
const blocks = ['08:00-10:00', '10:00-12:00', '14:00-16:00', '16:00-18:00'];
test('valida fechas reales y bloques de entrega',()=>{assert.equal(isValidDate('2026-11-15'),true);assert.equal(isValidDate('2026-02-30'),false);assert.equal(isValidBlock('08:00-10:00',blocks),true);assert.equal(isValidBlock('12:00-14:00',blocks),false);});
test('calcula distancia y ETA y rechaza valores inválidos',()=>{const km=haversineKm({lat:-12.0464,lng:-77.0428},{lat:-12.0553,lng:-77.0450});assert.ok(km>0.5&&km<1.2);assert.equal(haversineKm({lat:'x',lng:0},{lat:0,lng:0}),null);assert.equal(estimateEtaMinutes(10,20),30);assert.equal(estimateEtaMinutes(10,0),null);});
test('avanza periodicidad semanal, quincenal y mensual',()=>{assert.equal(nextRecurringDate('2026-11-16','SEMANAL'),'2026-11-23');assert.equal(nextRecurringDate('2026-11-16','QUINCENAL'),'2026-11-30');assert.equal(nextRecurringDate('2026-11-15','MENSUAL'),'2026-12-15');assert.equal(nextRecurringDate('2027-01-31','MENSUAL'),'2027-03-01');});
