import { EDAD_MINIMA_PANEL, EDAD_MINIMA_RESERVA_ONLINE, parsearFechaNacimiento } from './fecha-nacimiento.util';

describe('parsearFechaNacimiento', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-14T15:00:00.000Z') }));
  afterEach(() => jest.useRealTimers());

  it('should accept a cliente that turns 16 today and reject one that turns 16 tomorrow (reserva online)', () => {
    expect(parsearFechaNacimiento('2010-12-14', EDAD_MINIMA_RESERVA_ONLINE)).toEqual(new Date('2010-12-14T00:00:00.000Z'));
    expect(() => parsearFechaNacimiento('2010-12-15', EDAD_MINIMA_RESERVA_ONLINE)).toThrow('la edad mínima es 16 años');
  });

  it('should let the panel load a younger cliente, but not one with the current año', () => {
    expect(parsearFechaNacimiento('2018-03-01', EDAD_MINIMA_PANEL)).toEqual(new Date('2018-03-01T00:00:00.000Z'));
    expect(() => parsearFechaNacimiento('2026-03-31', EDAD_MINIMA_PANEL)).toThrow('Revisá el año');
  });

  it.each(['1995-02-30', '1899-12-31', 'cualquiera'])('should reject %s', (valor) => {
    expect(() => parsearFechaNacimiento(valor, EDAD_MINIMA_PANEL)).toThrow();
  });
});
