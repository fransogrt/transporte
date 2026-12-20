import { filaQueRecogeElFoco } from './pantalla';

describe('Foco tras eliminar una fila del listado', () => {
  it('lo recoge la fila que pasa a ocupar el lugar de la eliminada', () => {
    expect(filaQueRecogeElFoco(0, 4)).toBe(0);
    expect(filaQueRecogeElFoco(2, 4)).toBe(2);
  });

  it('si la eliminada era la última, lo recoge la anterior', () => {
    expect(filaQueRecogeElFoco(4, 4)).toBe(3);
  });

  it('si no queda ninguna, no hay fila que lo recoja', () => {
    expect(filaQueRecogeElFoco(0, 0)).toBe(-1);
  });
});
