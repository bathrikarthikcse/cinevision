import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  clampPositionToAuditorium,
  computeAuditoriumCameraPose,
  inspectSceneMetrics,
  stepFirstPersonMovement,
  validateGlbOrGltfBytes,
} from './modelInspector';
import {
  computeSeatViewingMetrics,
  extractAuditoriumAnchors,
  findAdjacentAvailableSeat,
  findScreenProjectionMesh,
  normalizeScreenFrontUVs,
  resolveWalkCollision,
} from './seatSystem';

test('validateGlbOrGltfBytes rejects HTML SPA fallback responses', () => {
  const html = '<!doctype html><html><body>CineVision</body></html>';
  const buf = new TextEncoder().encode(html).buffer;

  const byContentType = validateGlbOrGltfBytes(buf, 'text/html; charset=utf-8');
  assert.equal(byContentType.valid, false);
  assert.match(byContentType.reason ?? '', /HTML/i);

  const byMagic = validateGlbOrGltfBytes(buf, null);
  assert.equal(byMagic.valid, false);
  assert.match(byMagic.reason ?? '', /HTML/i);
});

test('validateGlbOrGltfBytes accepts valid GLB v2 header and GLTF JSON', () => {
  const glb = new ArrayBuffer(20);
  const view = new DataView(glb);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, 20, true); // length

  const glbResult = validateGlbOrGltfBytes(glb, 'model/gltf-binary');
  assert.equal(glbResult.valid, true);
  assert.equal(glbResult.format, 'glb');

  const gltfJson = JSON.stringify({ asset: { version: '2.0' }, scenes: [] });
  const gltfBuf = new TextEncoder().encode(gltfJson).buffer;
  const gltfResult = validateGlbOrGltfBytes(gltfBuf, 'model/gltf+json');
  assert.equal(gltfResult.valid, true);
  assert.equal(gltfResult.format, 'gltf');
});

test('validateGlbOrGltfBytes rejects undersized or corrupt buffers', () => {
  const tiny = new ArrayBuffer(4);
  assert.equal(validateGlbOrGltfBytes(tiny).valid, false);

  const randomBytes = new Uint8Array(32).fill(0xaa).buffer;
  assert.equal(validateGlbOrGltfBytes(randomBytes).valid, false);
});

test('inspectSceneMetrics measures dimensions, counts, and named screen/seat candidates', () => {
  const group = new THREE.Group();

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.2, 26),
    new THREE.MeshStandardMaterial({ color: 0x111111 }),
  );
  floor.name = 'Auditorium_Floor';
  floor.position.set(0, 0.1, 0);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  screen.name = 'Cinema_Screen_Surface';
  screen.position.set(0, 4.2, -12.5);

  const seatA = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.9, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x222222 }),
  );
  seatA.name = 'Seat_RowA_01';
  seatA.position.set(-2, 0.65, 2);

  group.add(floor, screen, seatA);

  const report = inspectSceneMetrics(group, '/models/theatre.glb', {
    fileSizeBytes: 102400,
  });

  assert.equal(report.dimensions.width, 18);
  assert.equal(report.dimensions.depth, 26);
  assert.ok(report.dimensions.height > 7);
  assert.equal(report.orientation.longestAxis, 'Z');
  assert.equal(report.orientation.scaleClass, 'architectural');
  assert.equal(report.hierarchy.meshCount, 3);
  assert.equal(report.hierarchy.materialCount, 3);
  assert.ok(report.hierarchy.triangleCount > 0);
  assert.deepEqual(report.detectedNodes.screenCandidates, ['Cinema_Screen_Surface']);
  assert.equal(report.detectedNodes.seatSampleCount, 1);
});

test('extractAuditoriumAnchors finds screen target, seat eye pose, and colliders', () => {
  const group = new THREE.Group();

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 5),
    new THREE.MeshStandardMaterial(),
  );
  screen.name = 'Main_Screen';
  screen.position.set(0, 4, -10);

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.0, 0.7),
    new THREE.MeshStandardMaterial(),
  );
  seat.name = 'Seat_B4';
  seat.position.set(1.5, 0.5, 3);

  group.add(screen, seat);

  const report = inspectSceneMetrics(group, '/models/theatre.glb');
  const anchors = extractAuditoriumAnchors(group, report);

  assert.deepEqual(anchors.screenTarget, [0, 4, -10]);
  assert.equal(anchors.seats.length, 1);
  assert.equal(anchors.seats[0].name, 'Seat_B4');
  assert.ok(anchors.seats[0].eyePosition[1] >= 1.05);
  assert.deepEqual(anchors.seats[0].lookTarget, [0, 4, -10]);
  assert.equal(anchors.colliders.length, 1);
});

test('extractAuditoriumAnchors computes exact indexed bounds when meshes share a POSITION buffer', () => {
  const sharedPositions = new THREE.BufferAttribute(
    new Float32Array([
      // Floor span (-7, 0, -10) .. (7, 0, 10)
      -7, 0, -10,
      7, 0, -10,
      7, 0, 10,
      -7, 0, 10,
      // Screen quad at z=-9.5, y=2..6, x=-4..4
      -4, 2, -9.5,
      4, 2, -9.5,
      4, 6, -9.5,
      -4, 6, -9.5,
      // Seat box at z=3, x=-0.4..0.4, y=0..1
      -0.4, 0, 2.6,
      0.4, 0, 2.6,
      0.4, 1, 3.4,
      -0.4, 1, 3.4,
    ]),
    3,
  );

  const floorGeo = new THREE.BufferGeometry();
  floorGeo.setAttribute('position', sharedPositions);
  floorGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial());
  floor.name = 'Auditorium_Floor';

  const screenGeo = new THREE.BufferGeometry();
  screenGeo.setAttribute('position', sharedPositions);
  screenGeo.setIndex([4, 5, 6, 4, 6, 7]);
  const screen = new THREE.Mesh(screenGeo, new THREE.MeshStandardMaterial());
  screen.name = 'Cinema_Screen_Main';

  const seatGeo = new THREE.BufferGeometry();
  seatGeo.setAttribute('position', sharedPositions);
  seatGeo.setIndex([8, 9, 10, 8, 10, 11]);
  const seat = new THREE.Mesh(seatGeo, new THREE.MeshStandardMaterial());
  seat.name = 'Seat_Center_C5';

  const group = new THREE.Group();
  group.add(floor, screen, seat);

  const report = inspectSceneMetrics(group, '/models/theatre.glb');
  const anchors = extractAuditoriumAnchors(group, report);

  assert.deepEqual(anchors.screenTarget, [0, 4, -9.5]);
  assert.equal(anchors.seats.length, 1);
  assert.deepEqual(anchors.seats[0].seatCenter, [0, 0.5, 3]);
  assert.ok(anchors.seats[0].eyePosition[2] === 3);
  assert.ok(anchors.seats[0].eyePosition[1] > 1.0 && anchors.seats[0].eyePosition[1] < 1.5);
  assert.deepEqual(anchors.seats[0].lookTarget, [0, 4, -9.5]);
  assert.equal(anchors.colliders.length, 1);
});

test('resolveWalkCollision prevents walking straight through a seat/wall collider', () => {
  const colliders = [
    { minX: -1, maxX: 1, minY: 0, maxY: 2, minZ: -1, maxZ: 1 },
  ];
  const resolved = resolveWalkCollision(
    { x: 0, y: 1.6, z: 1.5 },
    { x: 0, y: 1.6, z: 0.9 },
    colliders,
    0.25,
  );
  assert.ok(resolved.z >= 1.24, `Expected z >= 1.24 outside collider, got ${resolved.z}`);
});

test('computeAuditoriumCameraPose frames architectural bounds inside the hall', () => {
  const pose = computeAuditoriumCameraPose({
    sourceUrl: '/models/theatre.glb',
    sourceLabel: 'Main Auditorium',
    fileSizeBytes: null,
    dimensions: { width: 20, height: 10, depth: 30, maxDimension: 30 },
    bounds: {
      min: [-10, 0, -15],
      max: [10, 10, 15],
      center: [0, 5, 0],
    },
    orientation: {
      longestAxis: 'Z',
      forwardAxisHint: '-Z',
      groundedOffsetY: 0,
      scaleClass: 'architectural',
    },
    hierarchy: {
      meshCount: 10,
      materialCount: 4,
      vertexCount: 1000,
      triangleCount: 500,
      animationCount: 0,
      embeddedCameraCount: 0,
      embeddedLightCount: 0,
    },
    detectedNodes: {
      screenCandidates: ['Screen'],
      seatSampleCount: 12,
      seatSampleNames: ['Seat_01'],
    },
  });

  assert.ok(pose.position[2] > 0, 'Camera should start toward rear aisle (+Z)');
  assert.ok(pose.target[2] < 0, 'Camera target should look toward screen (-Z)');
  assert.ok(pose.position[1] > 1 && pose.position[1] < 10);
  assert.ok(pose.walkSpeed > 1);
});

test('clampPositionToAuditorium keeps position inside bounds with margin', () => {
  const clamped = clampPositionToAuditorium(
    { x: 50, y: -5, z: -40 },
    { min: [-10, 0, -15], max: [10, 10, 15] },
    0.5,
  );
  assert.equal(clamped.x, 9.5);
  assert.equal(clamped.y, 0.45);
  assert.equal(clamped.z, -14.5);
});

test('extractAuditoriumAnchors extracts 150 individual seats from batched stadium seating', () => {
  const verts = new Float32Array(150 * 12); // 4 vertices per quad * 150 seats
  const indices = new Uint16Array(150 * 6); // 2 triangles (6 indices) per seat

  for (let s = 0; s < 150; s++) {
    const rowIdx = Math.floor(s / 15);
    const seatInRow = (s % 15) + 1;
    const z = -1.4 + rowIdx * 1.1;
    const x = -3.9 + (seatInRow - 1) * 0.56;
    const y = 0.5 + rowIdx * 0.45;

    const baseV = s * 4;
    verts[baseV * 3 + 0] = x - 0.25; verts[baseV * 3 + 1] = y; verts[baseV * 3 + 2] = z - 0.25;
    verts[(baseV + 1) * 3 + 0] = x + 0.25; verts[(baseV + 1) * 3 + 1] = y; verts[(baseV + 1) * 3 + 2] = z - 0.25;
    verts[(baseV + 2) * 3 + 0] = x + 0.25; verts[(baseV + 2) * 3 + 1] = y + 0.7; verts[(baseV + 2) * 3 + 2] = z + 0.25;
    verts[(baseV + 3) * 3 + 0] = x - 0.25; verts[(baseV + 3) * 3 + 1] = y + 0.7; verts[(baseV + 3) * 3 + 2] = z + 0.25;

    const baseI = s * 6;
    indices[baseI + 0] = baseV;
    indices[baseI + 1] = baseV + 1;
    indices[baseI + 2] = baseV + 2;
    indices[baseI + 3] = baseV;
    indices[baseI + 4] = baseV + 2;
    indices[baseI + 5] = baseV + 3;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geom.setIndex(new THREE.BufferAttribute(indices, 1));
  const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial());
  mesh.name = 'Seating: 150 rocker seats in 10 stepped rows of 15 - Seat fabric, cinema red';

  const group = new THREE.Group();
  group.add(mesh);

  const report = inspectSceneMetrics(group, '/models/theatre.glb');
  const anchors = extractAuditoriumAnchors(group, report);

  assert.equal(anchors.seats.length, 150);
  assert.equal(anchors.seats[0].name, 'Row A · Seat 1');
  assert.equal(anchors.seats[0].rowLetter, 'A');
  assert.equal(anchors.seats[0].seatNumber, 1);
  assert.equal(anchors.seats[149].name, 'Row J · Seat 15');
  assert.equal(anchors.seats[149].rowLetter, 'J');
  assert.equal(anchors.seats[149].seatNumber, 15);
  // Verify stadium rise: rear row eye position is higher than front row eye position
  assert.ok(anchors.seats[149].eyePosition[1] > anchors.seats[0].eyePosition[1] + 3.0);
});

test('stepFirstPersonMovement advances forward along yaw=0 (-Z) and applies sprint', () => {
  const walk = stepFirstPersonMovement(
    { x: 0, y: 1.7, z: 5 },
    0,
    {
      forward: true,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false,
      sprint: false,
    },
    4,
    0.05,
  );
  assert.ok(Math.abs(walk.x) < 1e-6);
  assert.ok(Math.abs(walk.z - 4.8) < 1e-6);

  const sprint = stepFirstPersonMovement(
    { x: 0, y: 1.7, z: 5 },
    0,
    {
      forward: true,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false,
      sprint: true,
    },
    4,
    0.05,
  );
  assert.ok(sprint.z < walk.z);
});

test('findScreenProjectionMesh ignores auditorium shell/booth/masking and selects white screen', () => {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(16, 1, 2), new THREE.MeshStandardMaterial());
  shell.name = 'Auditorium_shell:_stepped_stadium_floor,_screen_wall_-_Black_plastic_/_velvet_masking';

  const masking = new THREE.Mesh(new THREE.BoxGeometry(15, 7, 0.2), new THREE.MeshStandardMaterial());
  masking.name = 'Curved_screen_14_x_6_m_with_black_masking_-_Black_plastic_/_velvet_masking';

  const actualScreen = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshStandardMaterial());
  actualScreen.name = 'Curved_screen_14_x_6_m_with_black_masking_-_Projection_screen,_white_(faintly_lit)';

  const booth = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 1), new THREE.MeshStandardMaterial());
  booth.name = 'Projection_booth_with_glazed_ports_(rear)_-_Glass_(alpha-blended)';

  group.add(shell, masking, actualScreen, booth);

  const detected = findScreenProjectionMesh(group);
  assert.equal(detected, actualScreen);
});

test('normalizeScreenFrontUVs maps front vertices to [0..1] and hides non-front bevel UVs', () => {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array([
    -7, 1.3, -10,
    7, 1.3, -10,
    7, 7.3, -10,
    -7, 7.3, -10,
    // back vertex
    -7, 1.3, -10.5,
  ]);
  const normals = new Float32Array([
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
    0, 0, 1,
    0, 0, -1,
  ]);
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

  const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial());
  const ok = normalizeScreenFrontUVs(mesh);
  assert.equal(ok, true);

  const uv = geom.getAttribute('uv');
  assert.ok(Math.abs(uv.getX(0) - 0) < 1e-5);
  assert.ok(Math.abs(uv.getY(0) - 0) < 1e-5);
  assert.ok(Math.abs(uv.getX(2) - 1) < 1e-5);
  assert.ok(Math.abs(uv.getY(2) - 1) < 1e-5);
  assert.equal(uv.getX(4), -2);
  assert.equal(uv.getY(4), -2);
});

test('computeSeatViewingMetrics calculates accurate distance, angles, and tier', () => {
  const screenInfo = {
    meshName: 'Projection screen',
    center: [0, 4.45, -10.24] as [number, number, number],
    width: 14,
    height: 6,
    aspectRatio: 2.333,
    bounds: {
      min: [-7, 1.45, -10.6] as [number, number, number],
      max: [7, 7.45, -9.8] as [number, number, number],
    },
  };

  const centerSeat = {
    id: 'seat-E-8',
    name: 'Row E · Seat 8',
    rowLetter: 'E',
    rowNumber: 5,
    seatNumber: 8,
    meshUuid: 'm1',
    seatCenter: [0, 2.7, 3.0] as [number, number, number],
    bounds: { min: [-0.25, 2.3, 2.7] as [number, number, number], max: [0.25, 3.0, 3.3] as [number, number, number] },
    eyePosition: [0, 3.28, 2.95] as [number, number, number],
    lookTarget: [0, 4.45, -10.24] as [number, number, number],
  };

  const metrics = computeSeatViewingMetrics(centerSeat, screenInfo, 0.15);
  assert.equal(metrics.tier, 'middle');
  assert.equal(metrics.lateralZone, 'center');
  assert.equal(metrics.horizontalAngleDeg, 0);
  assert.ok(metrics.distanceMeters > 12 && metrics.distanceMeters < 15);
  assert.ok(metrics.horizontalFovSpanDeg > 45 && metrics.horizontalFovSpanDeg < 65);
});

test('findAdjacentAvailableSeat steps cleanly and skips occupied seats', () => {
  const makeSeat = (rowLetter: string, rowNumber: number, seatNumber: number, isOccupied = false) => ({
    id: `seat-${rowLetter}-${seatNumber}`,
    name: `Row ${rowLetter} · Seat ${seatNumber}`,
    rowLetter,
    rowNumber,
    seatNumber,
    meshUuid: 'm',
    seatCenter: [0, 0, 0] as [number, number, number],
    bounds: { min: [-0.2, 0, -0.2] as [number, number, number], max: [0.2, 0.8, 0.2] as [number, number, number] },
    eyePosition: [0, 1, 0] as [number, number, number],
    lookTarget: [0, 4, -10] as [number, number, number],
    isOccupied,
  });

  const seats = [
    makeSeat('D', 4, 7, false),
    makeSeat('D', 4, 8, true), // occupied in row closer
    makeSeat('E', 5, 6, true), // occupied left of E7
    makeSeat('E', 5, 5, false),
    makeSeat('E', 5, 7, false),
    makeSeat('E', 5, 8, false),
    makeSeat('F', 6, 8, false),
  ];

  const e7 = seats[4];
  assert.equal(findAdjacentAvailableSeat(seats, e7, 'left')?.id, 'seat-E-5');
  assert.equal(findAdjacentAvailableSeat(seats, e7, 'right')?.id, 'seat-E-8');
  assert.equal(findAdjacentAvailableSeat(seats, seats[5], 'closer')?.id, 'seat-D-7');
  assert.equal(findAdjacentAvailableSeat(seats, seats[5], 'back')?.id, 'seat-F-8');
  assert.equal(findAdjacentAvailableSeat(seats, seats[6], 'back'), null);
});


