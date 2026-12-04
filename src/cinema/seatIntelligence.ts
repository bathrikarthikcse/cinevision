import * as THREE from 'three';
import { computeSeatViewingMetrics } from './seatSystem';
import type {
  ContiguousSeatGroup,
  RecommendationObjective,
  ScreenInfo,
  SeatRecommendation,
  SeatScoringBreakdown,
  SeatTarget,
  UserSeatPreferences,
} from './types';

/**
 * Default user seat preferences representing a balanced cinematic experience.
 */
export const DEFAULT_USER_PREFERENCES: UserSeatPreferences = {
  centerWeight: 0.5,
  distancePreference: 'balanced',
  aisleWeight: 0.2,
  groupSize: 2,
  prioritizeAccessibility: false,
};

/**
 * Calculates deterministic viewing scores (0 - 100) for a seat based on
 * THX and SMPTE architectural projection standards.
 */
export function calculateSeatScore(
  seat: SeatTarget,
  screenInfo: ScreenInfo,
  preferences: UserSeatPreferences = DEFAULT_USER_PREFERENCES,
  floorMinY = 0.15,
): SeatScoringBreakdown {
  const metrics = computeSeatViewingMetrics(seat, screenInfo, floorMinY);

  // 1. Distance Score: Ideal THX distance for 14m screen is ~13.5m
  const targetDistance =
    preferences.distancePreference === 'front'
      ? 8.5
      : preferences.distancePreference === 'rear'
      ? 18.0
      : 13.5;
  const distDiff = Math.abs(metrics.distanceMeters - targetDistance);
  const distanceScore = Math.max(
    10,
    Math.min(100, Math.round(100 * Math.exp(-0.5 * Math.pow(distDiff / 4.2, 2)))),
  );

  // 2. Centeredness Score: 0° is dead center (Seat 8)
  const angleRad = (metrics.horizontalAngleDeg * Math.PI) / 180;
  const centerednessScore = Math.max(
    15,
    Math.min(100, Math.round(100 * Math.pow(Math.cos(angleRad), 2.2))),
  );

  // 3. Gaze Comfort Score: SMPTE recommends <= 15° upward gaze, max 35°
  let gazeComfortScore = 100;
  if (metrics.verticalAngleDeg > 12) {
    gazeComfortScore = Math.max(20, Math.round(100 - (metrics.verticalAngleDeg - 12) * 4.5));
  } else if (metrics.verticalAngleDeg < -6) {
    gazeComfortScore = Math.max(40, Math.round(100 - Math.abs(metrics.verticalAngleDeg + 6) * 3));
  }

  // 4. FOV Immersion Score: THX reference is 36° to 45°
  let fovImmersionScore = 95;
  if (metrics.horizontalFovSpanDeg >= 36 && metrics.horizontalFovSpanDeg <= 46) {
    fovImmersionScore = 98;
  } else if (metrics.horizontalFovSpanDeg < 36) {
    fovImmersionScore = Math.max(25, Math.round(95 - (36 - metrics.horizontalFovSpanDeg) * 3.8));
  } else {
    // Very wide FOV in front row
    fovImmersionScore = Math.max(35, Math.round(98 - (metrics.horizontalFovSpanDeg - 46) * 2.2));
  }

  // 5. Access & Convenience Score: Aisle or step-free accessibility
  let accessScore = 65;
  if (seat.isAccessible) {
    accessScore = 100;
  } else if (seat.isAisleSeat) {
    accessScore = 96;
  } else if (seat.seatNumber === 2 || seat.seatNumber === 14) {
    accessScore = 86;
  } else if (seat.seatNumber >= 6 && seat.seatNumber <= 10) {
    accessScore = 60; // Deep center requires patron crossing
  }

  // Weighted composite based on user preferences
  const cw = preferences.centerWeight;
  const aw = preferences.aisleWeight;
  const baseWeight = Math.max(0.1, 1 - (cw * 0.4 + aw * 0.4));

  let composite =
    distanceScore * 0.3 * baseWeight +
    centerednessScore * (0.3 + cw * 0.3) +
    gazeComfortScore * 0.2 * baseWeight +
    fovImmersionScore * 0.2 * baseWeight +
    accessScore * (aw * 0.5);

  const totalWeight = 0.3 * baseWeight + (0.3 + cw * 0.3) + 0.2 * baseWeight + 0.2 * baseWeight + (aw * 0.5);
  let finalComposite = Math.round(composite / totalWeight);

  if (preferences.prioritizeAccessibility && seat.isAccessible) {
    finalComposite = Math.min(100, finalComposite + 15);
  }

  finalComposite = Math.max(10, Math.min(100, finalComposite));

  const grade: 'A+' | 'A' | 'B+' | 'B' | 'C' =
    finalComposite >= 93
      ? 'A+'
      : finalComposite >= 84
      ? 'A'
      : finalComposite >= 74
      ? 'B+'
      : finalComposite >= 62
      ? 'B'
      : 'C';

  return {
    compositeScore: finalComposite,
    distanceScore,
    centerednessScore,
    gazeComfortScore,
    fovImmersionScore,
    accessScore,
    grade,
  };
}

/**
 * Generates transparent architectural advantages and limitations for a seat.
 */
export function generateSeatInsights(
  seat: SeatTarget,
  metrics: ReturnType<typeof computeSeatViewingMetrics>,
  score: SeatScoringBreakdown,
): { advantages: string[]; limitations: string[] } {
  const advantages: string[] = [];
  const limitations: string[] = [];

  // Advantages
  if (score.centerednessScore >= 95) {
    advantages.push('Positioned on the primary optical screen axis (dead center)');
  } else if (score.centerednessScore >= 80) {
    advantages.push('Balanced central viewing angle with minimal lateral skew');
  }

  if (metrics.horizontalFovSpanDeg >= 36 && metrics.horizontalFovSpanDeg <= 46) {
    advantages.push(`Optimal ${metrics.horizontalFovSpanDeg}° THX field of view for high visual immersion`);
  } else if (metrics.horizontalFovSpanDeg > 46) {
    advantages.push(`Expansive panoramic ${metrics.horizontalFovSpanDeg}° field of view for full peripheral engagement`);
  }

  if (metrics.verticalAngleDeg >= 0 && metrics.verticalAngleDeg <= 12) {
    advantages.push(`Ergonomic ${metrics.verticalAngleDeg}° vertical gaze angle well within SMPTE comfort limits`);
  }

  if (seat.tier === 'vip') {
    advantages.push('VIP Recliner tier with premium motorized seating and extra legroom');
  } else if (seat.tier === 'prime') {
    advantages.push('Prime stadium elevation offering unobstructed sightline over front rows');
  }

  if (seat.isAccessible) {
    advantages.push('Step-free accessible wheelchair bay with level entrance & companion space');
  } else if (seat.isAisleSeat) {
    advantages.push('Direct aisle access for quick, hassle-free egress');
  }

  // Limitations / Trade-offs
  if (metrics.verticalAngleDeg > 14) {
    limitations.push(`Upward gaze of +${metrics.verticalAngleDeg}° requires slight head tilt for prolonged viewing`);
  }

  if (metrics.horizontalAngleDeg > 16) {
    limitations.push(`Off-axis lateral angle of ${metrics.horizontalAngleDeg}° produces minor screen perspective compression`);
  }

  if (metrics.horizontalFovSpanDeg < 32) {
    limitations.push(`Narrower ${metrics.horizontalFovSpanDeg}° field of view gives a more distant perspective`);
  }

  if (!seat.isAisleSeat && (seat.seatNumber >= 6 && seat.seatNumber <= 10)) {
    limitations.push('Deep row interior requires traversing past other patrons to enter/exit');
  }

  if (seat.rowNumber <= 2) {
    limitations.push('Close proximity to front stage; rapid eye scanning required for wide action scenes');
  }

  // Fallbacks to guarantee informative UI
  if (advantages.length === 0) {
    advantages.push('Reliable standard cinema seating with complete screen visibility');
  }
  if (limitations.length === 0) {
    limitations.push('No significant architectural sightline compromises observed');
  }

  return {
    advantages: advantages.slice(0, 3),
    limitations: limitations.slice(0, 2),
  };
}

/**
 * Evaluates and ranks seats according to an objective or tailored preferences.
 */
export function getSeatRecommendations(
  seats: SeatTarget[],
  screenInfo: ScreenInfo,
  objective: RecommendationObjective = 'best_overall',
  preferences: UserSeatPreferences = DEFAULT_USER_PREFERENCES,
  limit = 6,
): SeatRecommendation[] {
  // Only recommend non-occupied seats
  const availableSeats = seats.filter((s) => !s.isOccupied);

  const evaluated = availableSeats.map((seat) => {
    const metrics = computeSeatViewingMetrics(seat, screenInfo);
    const score = calculateSeatScore(seat, screenInfo, preferences);
    const { advantages, limitations } = generateSeatInsights(seat, metrics, score);

    // Calculate objective-specific fitness
    let fitness = score.compositeScore;

    switch (objective) {
      case 'best_overall':
        fitness = score.compositeScore;
        break;
      case 'best_center':
        fitness = score.centerednessScore * 0.7 + score.distanceScore * 0.3;
        break;
      case 'best_distance':
        fitness = score.distanceScore * 0.7 + score.fovImmersionScore * 0.3;
        break;
      case 'best_front':
        fitness = (seat.rowNumber <= 3 ? 100 : 40 - seat.rowNumber * 5) + metrics.horizontalFovSpanDeg;
        break;
      case 'best_rear':
        fitness = (seat.rowNumber >= 8 ? 100 : seat.rowNumber * 10) + score.gazeComfortScore * 0.4;
        break;
      case 'best_aisle':
        fitness = (seat.isAisleSeat ? 60 : 0) + score.accessScore * 0.4 + score.compositeScore * 0.4;
        break;
      case 'best_accessible':
        fitness = (seat.isAccessible ? 100 : seat.rowLetter === 'A' ? 70 : 10) + score.compositeScore * 0.2;
        break;
      case 'best_group':
        fitness = score.compositeScore;
        break;
    }

    return {
      seat,
      metrics,
      score,
      fitness,
      advantages,
      limitations,
    };
  });

  // Sort descending by fitness
  evaluated.sort((a, b) => b.fitness - a.fitness);

  return evaluated.slice(0, limit).map((item, index) => ({
    seat: item.seat,
    metrics: item.metrics,
    score: item.score,
    primaryObjective: objective,
    advantages: item.advantages,
    limitations: item.limitations,
    rank: index + 1,
  }));
}

/**
 * Finds contiguous blocks of available seats in the same row.
 */
export function findContiguousGroups(
  seats: SeatTarget[],
  screenInfo: ScreenInfo,
  groupSize: number,
  limit = 5,
): ContiguousSeatGroup[] {
  if (groupSize <= 0) return [];

  // Group seats by row
  const rowsMap = new Map<string, SeatTarget[]>();
  seats.forEach((seat) => {
    const list = rowsMap.get(seat.rowLetter) ?? [];
    list.push(seat);
    rowsMap.set(seat.rowLetter, list);
  });

  const candidates: ContiguousSeatGroup[] = [];

  rowsMap.forEach((rowSeats, rowLetter) => {
    // Sort seats by seatNumber ascending
    const sorted = [...rowSeats].sort((a, b) => a.seatNumber - b.seatNumber);

    for (let i = 0; i <= sorted.length - groupSize; i++) {
      const window = sorted.slice(i, i + groupSize);

      // Verify seats are strictly contiguous (seatNumber increments by 1) and all available
      let isStrictlyContiguous = true;
      let allAvailable = true;

      for (let j = 0; j < window.length; j++) {
        if (window[j].isOccupied) {
          allAvailable = false;
          break;
        }
        if (j > 0 && window[j].seatNumber !== window[j - 1].seatNumber + 1) {
          isStrictlyContiguous = false;
          break;
        }
      }

      if (isStrictlyContiguous && allAvailable) {
        // Compute average score & price
        const scores = window.map((s) => calculateSeatScore(s, screenInfo).compositeScore);
        const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        const totalPrice = window.reduce((acc, s) => acc + (s.price ?? 15), 0);

        const grade: 'A+' | 'A' | 'B+' | 'B' | 'C' =
          avgScore >= 92 ? 'A+' : avgScore >= 83 ? 'A' : avgScore >= 72 ? 'B+' : avgScore >= 60 ? 'B' : 'C';

        candidates.push({
          id: `group-${rowLetter}-${window[0].seatNumber}-${window[window.length - 1].seatNumber}`,
          seats: window,
          rowLetter,
          rowNumber: window[0].rowNumber,
          startSeat: window[0].seatNumber,
          endSeat: window[window.length - 1].seatNumber,
          averageScore: avgScore,
          totalPrice,
          grade,
        });
      }
    }
  });

  // Sort candidates by averageScore descending, with slight bias toward central rows (E-G)
  candidates.sort((a, b) => b.averageScore - a.averageScore);

  return candidates.slice(0, limit);
}
