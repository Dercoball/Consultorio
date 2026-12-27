import { describe, expect, test } from 'vitest';
import { interpretarConSueltos, interpretarDictado, separarPacientes, textoDeResultados, sueltosSinIA } from '../src/lib/dictado.js';

const hoy = '2026-12-27';
const diagnosticos = ['FARINGITIS', 'NEUMONÍA'];
const d = (t) => interpretarDictado(t, { hoy, diagnosticos });

describe('primera vez o subsecuente', () => {
  test.each([
    ['paciente Ana López paciente subsecuente 34 años', 'subsecuente'],
    ['paciente Ana López sub secuente 34 años', 'subsecuente'],
    ['paciente Ana López su secuente 34 años', 'subsecuente'],
    ['paciente Ana López consecuente 34 años', 'subsecuente'],
    ['paciente Ana López segunda vez', 'subsecuente'],
    ['paciente Ana López paciente de primera vez', 'primera_vez'],
    ['paciente Ana López 1ra vez', 'primera_vez'],
    ['paciente Ana López no es primera vez', 'subsecuente'],
    ['paciente Ana López primera vez no perdón subsecuente', 'subsecuente'],
    ['paciente subsecuente Ana López 34 años', 'subsecuente'],
    ['folio 407 Ana López paciente subsecuente', 'subsecuente'],
  ])('%s', (texto, visita) => {
    expect(d(texto)).toMatchObject({ visita, paciente: 'Ana López' });
  });
  test('"consecuente a una caída" es parte del diagnóstico', () => {
    expect(d('diagnóstico dolor consecuente a caída').visita).toBeUndefined();
  });
});

describe('sexo y edad', () => {
  test.each([
    ['femenino 34', 'F', '34'], ['masculino de 45', 'M', '45'], ['sexo femenina edad es 34', 'F', '34'],
    ['mujer treinta y cuatro años', 'F', '34'], ['hombre treinta cuatro años', 'M', '34'],
    ['femenino 30 y 4 años', 'F', '34'], ['niña de 5 meses', 'F', '5M'], ['masculino 1 año y 3 meses', 'M', '1'],
  ])('%s', (texto, sexo, edad) => { expect(d(texto)).toMatchObject({ sexo, edad }); });
  test('lo que no es la edad', () => {
    expect(d('dolor de 3 meses de evolución').edad).toBeUndefined();
    expect(d('hipertensión hace 3 años').edad).toBeUndefined();
    expect(d('folio 40 femenino')).toEqual({ sexo: 'F', folio: '40' });
  });
});

describe('tipo de pago', () => {
  test.each([
    ['consulta general', 'general'], ['tipo general', 'general'], ['consulta nocturna', 'nocturna'],
    ['consulta general nocturna', 'nocturna'], ['consulta nocturna no perdón consulta general', 'general'],
    ['corta estancia', 'corta_estancia'], ['hospitalización', 'hospitalizacion'],
  ])('%s', (texto, tipo) => { expect(d(texto).tipo).toBe(tipo); });
});

test('dictado completo', () => {
  expect(d('folio B 2003 paciente Juan Pérez López masculino 34 años diagnóstico faringitis primera vez doctor Iñiguez sutura 5 puntos')).toEqual({
    folio: 'B-2003', paciente: 'Juan Pérez López', sexo: 'M', edad: '34', diagnostico: 'FARINGITIS', visita: 'primera_vez', medico: 'Iñiguez', puntos: 5,
  });
  expect(d('407 Pablo Zacarías Galván 15 12 26 55 años masculino neumonía')).toEqual({
    folio: '407', paciente: 'Pablo Zacarías Galván', fecha: '2026-12-15', edad: '55', sexo: 'M', diagnostico: 'NEUMONÍA',
  });
});

describe('correcciones', () => {
  test('corrige lo último que se dijo', () => {
    expect(d('sutura 5 puntos 34 años digo 43')).toEqual({ puntos: 5, edad: '43' });
    expect(d('sutura 5 puntos no no ponle 3').puntos).toBe(3);
    expect(d('diagnóstico faringitis perdón otitis media').diagnostico).toBe('OTITIS MEDIA');
  });
  test('quitar', () => {
    expect(d('sutura 4 puntos quítale la sutura').puntos).toBe(0);
    expect(d('férula y certificado médico quita el certificado médico').procedimientos).toEqual(['ferula']);
  });
});

test('dice lo que no supo dónde poner, sin perder lo demás', () => {
  const r = interpretarConSueltos('paciente Ana López vértigo raro 34 años curación grande femenino', { hoy, diagnosticos });
  expect(r.datos).toMatchObject({ edad: '34', sexo: 'F' });
  expect(r.sueltos).toEqual(['curación grande']);
  expect(sueltosSinIA(['curación grande'], { diagnostico: 'CURACIÓN GRANDE' })).toEqual([]);
});

test('una fecha futura no se acepta', () => {
  expect(d('fecha 15 1 27').fecha).toBeUndefined();
});

test('separa pacientes', () => {
  expect(separarPacientes('folio 1 Ana López 30 años folio 2 Luis Ruiz 40 años')).toHaveLength(2);
  expect(separarPacientes('folio 1 no perdón folio 2 Luis Ruiz 40 años')).toHaveLength(1);
});

describe('texto del reconocedor', () => {
  const res = (...l) => l.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal }));
  test('Safari: lo último que no marcó como final también cuenta', () => {
    expect(textoDeResultados(res(['paciente Ana López', true], ['femenino 34 años', false]))).toBe('paciente Ana López femenino 34 años');
  });
  test('Android: no repite lo ya dicho', () => {
    expect(textoDeResultados(res(['paciente', true], ['paciente Juan', true], ['paciente Juan Pérez', false]))).toBe('paciente Juan Pérez');
  });
});
