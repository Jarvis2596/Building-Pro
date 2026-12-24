import test from 'node:test';
import assert from 'node:assert/strict';
import { getSoilRecommendation, SOIL_RECOMMENDATIONS } from './soilData';
import { cloneTemplate, HOUSE_TEMPLATES } from './templates';
import { computeStructuralSummary, snapValue, validateProjectSNI } from './sniEngine';
import { calculateRab, exportBbsCsv, exportRabToCsv, exportShoppingCsv } from './calculator';
import { generateFloorPlanDxf } from './dxfExport';
import { ProjectState } from './types';

function makeProject(templateId = 'tipe_36'): ProjectState {
  const tpl = cloneTemplate(templateId);
  return {
    name: 'Rumah Uji SNI',
    lotWidth: tpl.lotWidth,
    lotDepth: tpl.lotDepth,
    targetArea: tpl.targetArea,
    floors: tpl.floors,
    hasBasement: tpl.hasBasement ?? false,
    archStyle: tpl.archStyle ?? 'tropis',
    soilType: 'sedang',
    activeFloorEdit: 1,
    templateId: tpl.id,
    regionId: 'jabodetabek',
    params: {
      wallHeight: 3.2,
      floorElevation: 0.45,
      roofPitchDeg: 30,
      overhang: 0.8,
      gridSnap: 0.5,
    },
    materials: {
      wall: 'hebel',
      frame: 'aluminium',
      roofStructure: 'baja_ringan',
      roofCover: 'genteng_beton',
      floor: 'keramik_40',
    },
    rooms: tpl.rooms,
    openings: tpl.openings,
    furniture: tpl.furniture,
    manualColumns: [],
    checklistDone: {},
    updatedAt: '2026-12-23T00:00:00Z',
  };
}

test('all 8 preset templates (incl. Jabodetabek 3F & Basement) have zero overlapping rooms per floor', () => {
  assert.ok(HOUSE_TEMPLATES.length >= 8, 'Expected at least 8 house templates');
  const eps = 0.001;
  for (const tpl of HOUSE_TEMPLATES) {
    for (let i = 0; i < tpl.rooms.length; i++) {
      const a = tpl.rooms[i];
      for (let j = i + 1; j < tpl.rooms.length; j++) {
        const b = tpl.rooms[j];
        if (a.floor !== b.floor) continue;
        const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.depth, b.y + b.depth) - Math.max(a.y, b.y);
        assert.ok(
          !(overlapX > eps && overlapY > eps),
          `${tpl.id} F${a.floor}: "${a.name}" overlaps "${b.name}"`,
        );
      }
    }
  }
});

test('soil recommendations cover all 4 PRD soil types with distinct 1F/2F/3F specs', () => {
  assert.equal(SOIL_RECOMMENDATIONS.length, 4);
  assert.match(getSoilRecommendation('keras').foundation1F, /Batu Kali/i);
  assert.match(getSoilRecommendation('lunak').foundation2F, /Mini Pile|Bore Pile/i);
  assert.match(getSoilRecommendation('sedang').foundation3F, /Bore Pile|Pile Cap/i);
  assert.match(getSoilRecommendation('urugan').sniNote, /Dilarang/i);
});

test('grid snapping aligns coordinates to 10cm or 50cm increments', () => {
  assert.equal(snapValue(2.74, 0.5), 2.5);
  assert.equal(snapValue(2.76, 0.5), 3.0);
  assert.equal(snapValue(2.74, 0.1), 2.7);
});

test('structural validator flags span > 4.0m and suggests practical column', () => {
  const project = makeProject('tipe_36');
  const living = project.rooms.find((r) => r.kind === 'living')!;
  living.width = 4.6;
  const issues = validateProjectSNI(project);
  const spanIssue = issues.find((i) => i.id === `span-${living.id}`);
  assert.ok(spanIssue, 'Expected SNI span warning for room width 4.6m');
  assert.equal(spanIssue?.severity, 'warning');
  assert.equal(spanIssue?.fixAction?.type, 'add_practical_column');
});

test('structural validator flags bedroom ventilation below 10% floor area', () => {
  const project = makeProject('tipe_36');
  const bedroom = project.rooms.find((r) => r.kind === 'bedroom')!;
  project.openings = project.openings.filter((o) => !(o.roomId === bedroom.id && o.type === 'window'));
  const issues = validateProjectSNI(project);
  const ventIssue = issues.find((i) => i.id === `vent-${bedroom.id}`);
  assert.ok(ventIssue, 'Expected ventilation warning when bedroom has no window');
  assert.equal(ventIssue?.fixAction?.type, 'add_window');
});

test('structural validator emits retaining wall info for basement and SPT warning for 3F', () => {
  const proj = makeProject('klasik_260_3lt_bsm');
  const issues = validateProjectSNI(proj);
  assert.ok(issues.some((i) => i.id === 'basement-rw'), 'Expected basement retaining wall info');
  assert.ok(issues.some((i) => i.id === 'three-floor-spt'), 'Expected 3-floor SPT warning');
});

test('RAB BoQ contains ZERO Lump Sum (ls) items across 1F, 2F, and 3F+Basement', () => {
  for (const id of ['tipe_36', 'tipe_100', 'amerika_210_3lt', 'klasik_260_3lt_bsm']) {
    const p = makeProject(id);
    const rab = calculateRab(p);
    const lsItems = rab.items.filter((it) => it.unit.trim().toLowerCase() === 'ls');
    assert.equal(lsItems.length, 0, `${id} still has Lump Sum items: ${lsItems.map((i) => i.code).join(', ')}`);
    assert.ok(rab.items.length >= 35, `${id} should have comprehensive measured BoQ lines`);
    assert.ok(rab.shoppingList.length >= 18, `${id} should have comprehensive shopping list`);
    assert.ok(rab.rebarSchedule.length >= 8, `${id} should have complete BBS schedule`);
    for (const s of rab.shoppingList) {
      assert.ok(s.buyQuantity > 0, `${s.name} buyQuantity must be positive`);
      assert.ok(s.wastePct >= 0, `${s.name} wastePct must be non-negative`);
    }
    for (const r of rab.rebarSchedule) {
      assert.ok(r.totalWeightKg > 0 && r.bars12m >= 1, `${r.markCode} must compute valid rebar weight and bars`);
    }
  }
});

test('RAB calculator responds to soil type, wall material, floor count, and regional index', () => {
  const base = makeProject('tipe_36');
  const rabBase = calculateRab(base);

  const softSoil = makeProject('tipe_36');
  softSoil.soilType = 'lunak';
  const rabSoft = calculateRab(softSoil);
  assert.ok(rabSoft.grandTotal > rabBase.grandTotal, 'Soft soil should increase foundation cost');

  const redBrick = makeProject('tipe_36');
  redBrick.materials.wall = 'bata_merah';
  const rabBrick = calculateRab(redBrick);
  assert.ok(rabBrick.grandTotal > rabBase.grandTotal, 'Bata merah should cost more than hebel');

  const twoFloor = makeProject('tipe_100');
  const rab2F = calculateRab(twoFloor);
  assert.ok(rab2F.grandTotal > rabBase.grandTotal, '2-floor Tipe 100 should cost more than Tipe 36');
  assert.equal(rab2F.divisions.length, 9, 'Must output all 9 PRD construction divisions');

  const threeFloorBsm = makeProject('klasik_260_3lt_bsm');
  const rab3F = calculateRab(threeFloorBsm);
  assert.ok(rab3F.grandTotal > rab2F.grandTotal, '3F + Basement should cost more than 2F Tipe 100');
  assert.ok(rab3F.rebarSchedule.some((r) => r.markCode === 'DW-B'), 'Expected basement retaining wall rebar mark');

  const jateng = makeProject('tipe_36');
  jateng.regionId = 'jawa_tengah';
  const rabJateng = calculateRab(jateng);
  assert.ok(rabJateng.grandTotal < rabBase.grandTotal, 'Jawa Tengah index should be cheaper than Jabodetabek');

  assert.match(exportRabToCsv(rabBase, base.name), /Estimasi Total RAB/);
  assert.match(exportShoppingCsv(rabBase, base.name), /Total Estimasi Belanja Material/);
  assert.match(exportBbsCsv(rabBase, base.name), /Jadwal Besi Cut & Bend/);
});

test('structural summary scales column sizing for 1F, 2F, and 3F buildings', () => {
  const s1 = computeStructuralSummary(makeProject('tipe_45'));
  const s2 = computeStructuralSummary(makeProject('tipe_100'));
  const s3 = computeStructuralSummary(makeProject('klasik_260_3lt_bsm'));
  assert.equal(s1.mainColumnSize, '15×20 cm');
  assert.equal(s2.mainColumnSize, '20×20 cm');
  assert.equal(s2.slabThicknessCm, 12);
  assert.equal(s3.mainColumnSize, '25×25 cm');
  assert.equal(s3.slabThicknessCm, 13);
  assert.ok(s3.basementAreaM2 > 40, 'Expected basement area > 40 m²');
});

test('DXF exporter produces valid ASCII R12 structure with TAPAK, DINDING, and KOLOM layers', () => {
  const dxf = generateFloorPlanDxf(makeProject('tipe_36'));
  assert.match(dxf, /SECTION/);
  assert.match(dxf, /TAPAK/);
  assert.match(dxf, /DINDING/);
  assert.match(dxf, /KOLOM/);
  assert.match(dxf, /EOF/);
});
