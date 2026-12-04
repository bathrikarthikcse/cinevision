import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSeatScore,
  generateSeatInsights,
  getSeatRecommendations,
  findContiguousGroups,
  DEFAULT_USER_PREFERENCES,
} from './seatIntelligence';
import type { ScreenInfo, SeatTarget } from './types';

const mockScreenInfo: ScreenInfo = {
  meshName: 'Mock 14x6m Screen',
  center: [0, 4.3, -10.2],
  width: 14,
  height: 6,
  aspectRatio: 14 / 6,
  bounds: {
    min: [-7, 1.3, -10.7],
    max: [7, 7.3, -9.7],
  },
};

function createMockSeat(rowLetter: string, rowNumber: number, seatNumber: number, isOccupied = false): SeatTarget {
  const x = (seatNumber - 8) * 0.6;
  const y = 0.5 + (rowNumber - 1) * 0.45;
  const z = -1.5 + (rowNumber - 1) * 0.95;
  const isAccessible = rowLetter === 'A' && (seatNumber <= 2 || seatNumber >= 14);
  const isAisleSeat = seatNumber === 1 || seatNumber === 15;
  const tier: 'vip' | 'prime' | 'standard' =
    ['I', 'J'].includes(rowLetter) ? 'vip' : ['E', 'F', 'G', 'H'].includes(rowLetter) ? 'prime' : 'standard';

  return {
    id: `seat-${rowLetter}-${seatNumber}`,
    name: `Row ${rowLetter} · Seat ${seatNumber}`,
    rowLetter,
    rowNumber,
    seatNumber,
    meshUuid: 'mock-mesh',
    seatCenter: [x, y, z],
    eyePosition: [x, y + 0.65, z + 0.2],
    lookTarget: [0, 4.3, -10.2],
    bounds: {
      min: [x - 0.25, y, z - 0.25],
      max: [x + 0.25, y + 0.8, z + 0.25],
    },
    tier,
    category: isAccessible ? 'accessible' : tier,
    price: isAccessible ? 15.0 : tier === 'vip' ? 22.0 : tier === 'prime' ? 18.5 : 15.0,
    isOccupied,
    isAisleSeat,
    isAccessible,
    legroomRating: isAccessible ? 5 : tier === 'vip' ? 5 : 4,
  };
}

test('calculateSeatScore: sweet spot seat (E-8) receives high score and A grade', () => {
  const sweetSeat = createMockSeat('E', 5, 8);
  const score = calculateSeatScore(sweetSeat, mockScreenInfo, DEFAULT_USER_PREFERENCES);

  assert.ok(score.compositeScore >= 85, `Expected high score for E-8, got ${score.compositeScore}`);
  assert.ok(['A+', 'A'].includes(score.grade), `Expected A or A+ grade, got ${score.grade}`);
  assert.ok(score.centerednessScore >= 95, `Expected high centeredness score for Seat 8, got ${score.centerednessScore}`);
});

test('calculateSeatScore: side front seat (A-1) has lower centeredness and steeper gaze', () => {
  const frontSide = createMockSeat('A', 1, 1);
  const sweetSeat = createMockSeat('E', 5, 8);

  const frontScore = calculateSeatScore(frontSide, mockScreenInfo);
  const sweetScore = calculateSeatScore(sweetSeat, mockScreenInfo);

  assert.ok(frontScore.centerednessScore < sweetScore.centerednessScore, 'A-1 should have lower centeredness than E-8');
  assert.ok(frontScore.gazeComfortScore <= sweetScore.gazeComfortScore, 'A-1 gaze comfort should be lower or equal to E-8');
});

test('calculateSeatScore: aisle seat receives high access score', () => {
  const aisleSeat = createMockSeat('F', 6, 1);
  const middleSeat = createMockSeat('F', 6, 8);

  const aisleScore = calculateSeatScore(aisleSeat, mockScreenInfo);
  const middleScore = calculateSeatScore(middleSeat, mockScreenInfo);

  assert.equal(aisleScore.accessScore, 96);
  assert.ok(aisleScore.accessScore > middleScore.accessScore, 'Aisle seat access score should exceed interior seat');
});

test('calculateSeatScore: accessible wheelchair bay receives 100 access score', () => {
  const accessSeat = createMockSeat('A', 1, 1);
  const score = calculateSeatScore(accessSeat, mockScreenInfo);

  assert.equal(score.accessScore, 100);
});

test('generateSeatInsights: provides clear advantages and trade-offs', () => {
  const seat = createMockSeat('E', 5, 8);
  const score = calculateSeatScore(seat, mockScreenInfo);
  const metrics = {
    seatId: seat.id,
    seatName: seat.name,
    distanceMeters: 13.8,
    horizontalAngleDeg: 0,
    verticalAngleDeg: 6.2,
    horizontalFovSpanDeg: 42.1,
    eyeHeightMeters: 1.45,
    tier: 'middle' as const,
    lateralZone: 'center' as const,
    screenVisibility: 'Optimal reference sightline',
  };

  const insights = generateSeatInsights(seat, metrics, score);
  assert.ok(insights.advantages.length > 0, 'Should provide at least one advantage');
  assert.ok(insights.limitations.length > 0, 'Should provide at least one limitation or fallback');
});

test('getSeatRecommendations: never recommends occupied seats', () => {
  const seats = [
    createMockSeat('E', 5, 8, true), // Occupied E-8
    createMockSeat('E', 5, 9, false),
    createMockSeat('E', 5, 7, false),
  ];

  const recs = getSeatRecommendations(seats, mockScreenInfo, 'best_overall');
  assert.ok(recs.every((r) => !r.seat.isOccupied), 'All recommendations must be unoccupied');
  assert.ok(recs.some((r) => r.seat.id === 'seat-E-9'));
});

test('getSeatRecommendations: best_accessible ranks accessible seats first', () => {
  const seats = [
    createMockSeat('E', 5, 8, false),
    createMockSeat('A', 1, 2, false), // Accessible
    createMockSeat('J', 10, 8, false),
  ];

  const recs = getSeatRecommendations(seats, mockScreenInfo, 'best_accessible');
  assert.ok(recs.length > 0);
  assert.equal(recs[0].seat.id, 'seat-A-2', 'Top accessible recommendation should be A-2');
});

test('getSeatRecommendations: best_aisle ranks aisle seats first', () => {
  const seats = [
    createMockSeat('E', 5, 8, false), // Center
    createMockSeat('E', 5, 1, false), // Aisle
  ];

  const recs = getSeatRecommendations(seats, mockScreenInfo, 'best_aisle');
  assert.ok(recs.length > 0);
  assert.equal(recs[0].seat.id, 'seat-E-1');
});

test('findContiguousGroups: finds consecutive available seat blocks of requested size', () => {
  const seats: SeatTarget[] = [];
  // Row E with seats 1..10 available, 11 occupied, 12..15 available
  for (let s = 1; s <= 15; s++) {
    seats.push(createMockSeat('E', 5, s, s === 11));
  }

  const groups3 = findContiguousGroups(seats, mockScreenInfo, 3);
  assert.ok(groups3.length > 0, 'Should find 3-person groups');

  for (const group of groups3) {
    assert.equal(group.seats.length, 3);
    assert.equal(group.endSeat - group.startSeat, 2);
    assert.ok(group.seats.every((s) => !s.isOccupied), 'All seats in group must be unoccupied');
    // Ensure seat 11 was not included in any group
    assert.ok(!group.seats.some((s) => s.seatNumber === 11));
  }
});
