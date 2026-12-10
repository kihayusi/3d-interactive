// Furniture uses the floor builder's existing material batches and collision registry.
// Coordinates below are relative to the room center and its finished floor.
export function furnishRoomLayout(layout, box, obstacle, cx, floorY, cz, roomWidth) {
  const wood = 0xb98d64;
  const steel = 0x48575c;
  const teal = 0x496873;
  const ivory = 0xe1e4df;
  const side = roomWidth / 4;

  function part(color, x, y, z, w, h, d) {
    box(color, cx + x, floorY + y, cz + z, w, h, d);
  }
  function footprint(x, z, w, d) {
    obstacle(cx + x, cz + z, w, d);
  }
  function table(x, z, w, d, color = wood) {
    part(color, x, .74, z, w, .08, d);
    for (const offset of [-1, 1]) {
      part(steel, x + offset * (w / 2 - .12), .35, z, .08, .7, d - .14);
    }
    footprint(x, z, w, d);
  }
  function seat(x, z, facing = 1, stool = false) {
    part(teal, x, .45, z, .46, .08, .46);
    part(steel, x, .23, z, .09, .42, .09);
    part(steel, x, .05, z, .4, .06, .4);
    if (!stool) part(teal, x, .68, z + facing * .21, .44, .47, .06);
    footprint(x, z, .46, .48);
  }
  function computer(x, z) {
    part(steel, x, .89, z - .15, .1, .22, .12);
    part(0x27343d, x, 1.13, z - .15, .65, .4, .06);
    part(0x86afbb, x, 1.13, z - .11, .59, .34, .015);
    part(steel, x, .8, z + .17, .46, .035, .16);
  }

  switch (layout) {
    case 'computer-lab':
      for (const x of [-side, side]) {
        for (const z of [-1.9, 1.4]) {
          table(x, z, 2.7, .85, ivory);
          for (const dx of [-.68, .68]) {
            computer(x + dx, z);
            seat(x + dx, z + .78);
          }
        }
      }
      break;
    case 'faculty-office':
      for (const x of [-side, side]) {
        table(x, -.8, 1.8, .9);
        computer(x, -.8);
        seat(x, .04);
        part(steel, x, .69, 2.1, .8, 1.38, .62);
        for (const y of [.27, .7, 1.13]) {
          part(0x899397, x, y, 1.77, .72, .39, .04);
          part(steel, x, y + .08, 1.73, .22, .04, .05);
        }
        footprint(x, 2.1, .8, .75);
      }
      break;
    case 'science-lab':
      for (const x of [-side, side]) {
        for (const z of [-1.8, 1.5]) {
          table(x, z, 2.55, 1, 0x64706f);
          part(ivory, x, .8, z, .64, .06, .45);
          part(steel, x, .835, z, .5, .015, .32);
          part(steel, x, .98, z - .24, .05, .38, .05);
          part(steel, x, 1.15, z - .13, .05, .05, .25);
          for (const dx of [-.78, .78]) seat(x + dx, z + .78, 1, true);
        }
      }
      break;
    case 'library':
      for (const x of [-side, side]) {
        part(wood, x, 1, -2.45, 2.7, 2, .08);
        for (const dx of [-1.32, 1.32]) part(wood, x + dx, 1, -2.25, .07, 2, .48);
        for (const y of [.15, .72, 1.29, 1.91]) part(wood, x, y, -2.25, 2.7, .07, .48);
        const covers = [0x51747a, 0xa16e54, 0x76805a, 0x6b6981];
        for (const y of [.39, .96, 1.53]) {
          for (let i = 0; i < 10; i++) part(covers[i % 4], x - 1.13 + i * .24, y, -2.25, .2, .4, .32);
        }
        footprint(x, -2.25, 2.7, .5);
        table(x, 1.25, 1.8, .9);
        seat(x, .43, -1);
        seat(x, 2.07);
      }
      break;
    case 'meeting-room':
      table(0, 0, roomWidth * .56, 1.45);
      for (const x of [-roomWidth * .19, 0, roomWidth * .19]) {
        seat(x, -1.15, -1);
        seat(x, 1.15);
      }
      break;
    case 'empty':
      break;
  }
}
