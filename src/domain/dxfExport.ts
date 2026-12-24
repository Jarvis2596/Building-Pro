import { computeStructuralSummary, isEnclosedRoom } from './sniEngine';
import { ProjectState } from './types';

function dxfLine(x1: number, y1: number, x2: number, y2: number, layer: string): string {
  return [
    '0',
    'LINE',
    '8',
    layer,
    '10',
    x1.toFixed(3),
    '20',
    (-y1).toFixed(3),
    '30',
    '0.0',
    '11',
    x2.toFixed(3),
    '21',
    (-y2).toFixed(3),
    '31',
    '0.0',
  ].join('\n');
}

function dxfText(x: number, y: number, text: string, height: number, layer: string): string {
  return [
    '0',
    'TEXT',
    '8',
    layer,
    '10',
    x.toFixed(3),
    '20',
    (-y).toFixed(3),
    '30',
    '0.0',
    '40',
    height.toFixed(3),
    '1',
    text.replace(/[\r\n]/g, ' '),
  ].join('\n');
}

/** Generate ASCII DXF R12 floor plan compatible with AutoCAD/LibreCAD */
export function generateFloorPlanDxf(project: ProjectState): string {
  const entities: string[] = [];
  const summary = computeStructuralSummary(project);

  // Lot boundary
  const W = project.lotWidth;
  const D = project.lotDepth;
  entities.push(dxfLine(0, 0, W, 0, 'TAPAK'));
  entities.push(dxfLine(W, 0, W, D, 'TAPAK'));
  entities.push(dxfLine(W, D, 0, D, 'TAPAK'));
  entities.push(dxfLine(0, D, 0, 0, 'TAPAK'));

  // Rooms
  const rooms = project.rooms.filter((r) => r.floor === project.activeFloorEdit);
  for (const r of rooms) {
    const layer = isEnclosedRoom(r) ? 'DINDING' : 'AREA_LUAR';
    entities.push(dxfLine(r.x, r.y, r.x + r.width, r.y, layer));
    entities.push(dxfLine(r.x + r.width, r.y, r.x + r.width, r.y + r.depth, layer));
    entities.push(dxfLine(r.x + r.width, r.y + r.depth, r.x, r.y + r.depth, layer));
    entities.push(dxfLine(r.x, r.y + r.depth, r.x, r.y, layer));
    entities.push(
      dxfText(r.x + r.width * 0.2, r.y + r.depth * 0.5, r.name, 0.22, 'TEKS'),
    );
    entities.push(
      dxfText(
        r.x + r.width * 0.2,
        r.y + r.depth * 0.5 + 0.35,
        `${r.width.toFixed(1)}x${r.depth.toFixed(1)}m (${(r.width * r.depth).toFixed(1)}m2)`,
        0.16,
        'DIMENSI',
      ),
    );
  }

  // Columns
  for (const c of summary.columns.filter((col) => col.floor === project.activeFloorEdit)) {
    const hw = c.widthCm / 200;
    const hd = c.depthCm / 200;
    entities.push(dxfLine(c.x - hw, c.y - hd, c.x + hw, c.y - hd, 'KOLOM'));
    entities.push(dxfLine(c.x + hw, c.y - hd, c.x + hw, c.y + hd, 'KOLOM'));
    entities.push(dxfLine(c.x + hw, c.y + hd, c.x - hw, c.y + hd, 'KOLOM'));
    entities.push(dxfLine(c.x - hw, c.y + hd, c.x - hw, c.y - hd, 'KOLOM'));
  }

  return [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
    ...entities,
    '0',
    'ENDSEC',
    '0',
    'EOF',
  ].join('\n');
}
