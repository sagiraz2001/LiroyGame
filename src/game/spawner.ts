import {
  CollectibleEntity,
  DifficultyPhase,
  Lane,
  ObstacleEntity,
  ObstacleKind,
  ObstacleVariant,
  RunCollectibleKind,
} from './types';

const LANES: readonly Lane[] = [-1, 0, 1];
const SPAWN_Z = 108;

/**
 * Calm, forgiving start (~17.5 m/s for the first 10-15 seconds), smoothly ramping
 * upward with both distance and elapsed run time up to 52 m/s.
 */
export function computeBaseSpeed(distance: number, runTime = 0): number {
  const calmRamp = Math.min(5, runTime * 0.42);
  const progressRamp = Math.max(0, distance - 120) * 0.024 + Math.max(0, runTime - 12) * 0.16;
  return Math.min(52, 17.5 + calmRamp + progressRamp);
}

export function getDifficultyPhase(distance: number, runTime: number): DifficultyPhase {
  if (distance < 180 && runTime < 15) return 1;
  if (distance < 480 && runTime < 35) return 2;
  return 3;
}

function randomItem<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function shuffle<T>(items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class Spawner {
  private nextId = 1;
  private nextObstacleDist = 36;
  private lastSafeLane: Lane = 0;
  private distSinceHummus = 0;
  private nextHummusInterval = 110;
  private distSinceBeans = 0;
  private nextBeansInterval = 68;
  private rowCount = 0;

  public reset(): void {
    this.nextId = 1;
    this.nextObstacleDist = 38;
    this.lastSafeLane = 0;
    this.distSinceHummus = 0;
    this.nextHummusInterval = randomRange(95, 138);
    this.distSinceBeans = 0;
    this.nextBeansInterval = randomRange(62, 92);
    this.rowCount = 0;
  }

  public seedOpening(collectibles: CollectibleEntity[]): void {
    // Welcoming slow-paced opening trail: bananas -> coins -> jump fish!
    for (let i = 0; i < 3; i++) {
      collectibles.push(this.makeCollectible('banana', 0, 24 + i * 3.2, 0.14));
    }
    for (let i = 0; i < 3; i++) {
      collectibles.push(this.makeCollectible('coin', 0, 38 + i * 3.0, 0.18));
    }
    collectibles.push(this.makeCollectible('fish', 0, 52, 0.88));
  }

  private makeObstacle(kind: ObstacleKind, lane: Lane, z: number): ObstacleEntity {
    const variant = Math.floor(Math.random() * 3) as ObstacleVariant;
    return {
      id: this.nextId++,
      kind,
      variant,
      lane,
      z,
      smashed: false,
      smashTime: 0,
      smashVx: 0,
      smashVy: 0,
      smashRot: 0,
      passed: false,
    };
  }

  private makeCollectible(
    kind: RunCollectibleKind,
    lane: Lane,
    z: number,
    yWorld = 0.14,
    isGolden = false
  ): CollectibleEntity {
    return {
      id: this.nextId++,
      kind,
      lane,
      laneX: lane,
      z,
      yWorld,
      bobPhase: Math.random() * Math.PI * 2,
      isGolden,
      collected: false,
      magnetized: false,
    };
  }

  public update(
    distance: number,
    runTime: number,
    deltaDist: number,
    baseSpeed: number,
    hasShield: boolean,
    turboActive: boolean,
    obstacles: ObstacleEntity[],
    collectibles: CollectibleEntity[]
  ): void {
    this.distSinceHummus += deltaDist;
    this.distSinceBeans += deltaDist;

    if (distance < this.nextObstacleDist) {
      return;
    }

    this.rowCount++;
    const phase = getDifficultyPhase(distance, runTime);

    // STRICT 3-lane fairness: ALWAYS preserve at least 1 completely open lane
    const safeLane: Lane = this.pickFairSafeLane(phase);
    const otherLanes = shuffle(LANES.filter((l) => l !== safeLane));
    const blockedObstacles: Array<{ lane: Lane; kind: ObstacleKind }> = [];

    if (phase === 1) {
      // Calm intro: 1 simple low or high obstacle (never a sudden wall at the start!)
      const kind: ObstacleKind = this.rowCount % 2 === 1 ? 'low' : 'high';
      blockedObstacles.push({ lane: otherLanes[0], kind });
    } else if (phase === 2) {
      // Mid escalation: 1 or 2 obstacles introducing full blockers cleanly
      const count = Math.random() < 0.56 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const lane = otherLanes[i];
        const kind: ObstacleKind =
          i === 0
            ? randomItem(['low', 'high', 'full'] as const)
            : Math.random() < 0.35
              ? 'full'
              : randomItem(['low', 'high'] as const);
        blockedObstacles.push({ lane, kind });
      }
    } else {
      // High-intensity late pier: 2 obstacles per row, 1 lane strictly clear
      for (let i = 0; i < 2; i++) {
        const lane = otherLanes[i];
        const kind = randomItem(['low', 'high', 'full', 'full'] as const);
        blockedObstacles.push({ lane, kind });
      }
    }

    for (const item of blockedObstacles) {
      obstacles.push(this.makeObstacle(item.kind, item.lane, SPAWN_Z));
    }

    // Guiding jump arcs (bananas/coins + elevated fish) & slide trails
    let placedSpecial = false;
    for (const item of blockedObstacles) {
      if (item.kind === 'low' && Math.random() < 0.72) {
        const arcHeights = [0.26, 0.78, 1.05, 0.78, 0.26];
        const arcOffsets = [-5.4, -2.7, 0, 2.7, 5.4];
        const useCoins = Math.random() < 0.35;
        arcOffsets.forEach((dz, idx) => {
          const isPeakFish = idx === 2 && !placedSpecial && Math.random() < 0.55;
          if (isPeakFish) {
            collectibles.push(this.makeCollectible('fish', item.lane, SPAWN_Z + dz, 1.0));
            placedSpecial = true;
          } else {
            collectibles.push(
              this.makeCollectible(useCoins ? 'coin' : 'banana', item.lane, SPAWN_Z + dz, arcHeights[idx])
            );
          }
        });
      } else if (item.kind === 'high' && Math.random() < 0.62) {
        const lineKind: RunCollectibleKind = Math.random() < 0.42 ? 'coin' : 'banana';
        for (const dz of [-3.4, 0, 3.4]) {
          collectibles.push(this.makeCollectible(lineKind, item.lane, SPAWN_Z + dz, 0.12));
        }
      }
    }

    // Safe lane rewards: power-ups, coins, bananas, eggplants, and elevated fish
    const shouldSpawnHummus =
      this.distSinceHummus >= this.nextHummusInterval && (!hasShield || this.distSinceHummus >= 220);
    const shouldSpawnBeans = !turboActive && this.distSinceBeans >= this.nextBeansInterval;

    if (shouldSpawnBeans) {
      const isGolden = Math.random() < 0.16;
      collectibles.push(this.makeCollectible('beans', safeLane, SPAWN_Z, 0.24, isGolden));
      this.distSinceBeans = 0;
      this.nextBeansInterval = randomRange(90, 138);
    } else if (shouldSpawnHummus) {
      collectibles.push(this.makeCollectible('hummus', safeLane, SPAWN_Z, 0.24));
      this.distSinceHummus = 0;
      this.nextHummusInterval = hasShield ? randomRange(175, 230) : randomRange(130, 190);
    } else {
      const roll = Math.random();
      if (roll < 0.34) {
        // Banana line
        const count = phase === 1 ? 3 : 3 + Math.floor(Math.random() * 3);
        const startZ = SPAWN_Z - ((count - 1) * 2.6) / 2;
        for (let i = 0; i < count; i++) {
          collectibles.push(this.makeCollectible('banana', safeLane, startZ + i * 2.6, 0.14));
        }
      } else if (roll < 0.64) {
        // Shiny coin strip inviting lane flow & fueling Leroy's Shop!
        const count = phase === 1 ? 3 : 4;
        const startZ = SPAWN_Z - ((count - 1) * 2.5) / 2;
        for (let i = 0; i < count; i++) {
          collectibles.push(this.makeCollectible('coin', safeLane, startZ + i * 2.5, 0.2));
        }
      } else if (roll < 0.84) {
        // Juicy eggplant bonus flanked by coins
        collectibles.push(this.makeCollectible('coin', safeLane, SPAWN_Z - 3.0, 0.18));
        collectibles.push(this.makeCollectible('eggplant', safeLane, SPAWN_Z, 0.22));
        collectibles.push(this.makeCollectible('coin', safeLane, SPAWN_Z + 3.0, 0.18));
      } else {
        // Elevated mid-air fish (reachable cleanly with the higher snappier jump!)
        collectibles.push(this.makeCollectible('fish', safeLane, SPAWN_Z, 0.9));
      }
    }

    // Proportional speed-scaled reaction gap (extra forgiving in Phase 1!)
    const gapFactor = phase === 1 ? 1.04 : phase === 2 ? 0.84 : 0.72;
    const minGap = phase === 1 ? 23 : 17;
    const gapBase = Math.max(minGap, baseSpeed * gapFactor) + randomRange(0, phase === 1 ? 5.5 : 4.2);
    const laneJumpPenalty = Math.abs(safeLane - this.lastSafeLane) === 2 ? baseSpeed * 0.2 : 0;
    const totalGap = gapBase + laneJumpPenalty;

    // Bonus between rows during longer gaps
    if (totalGap > 22 && Math.random() < 0.48) {
      const midZ = SPAWN_Z + totalGap * 0.48;
      const bonusRoll = Math.random();
      if (bonusRoll < 0.38) {
        collectibles.push(this.makeCollectible('coin', safeLane, midZ - 2.0, 0.2));
        collectibles.push(this.makeCollectible('coin', safeLane, midZ + 2.0, 0.2));
      } else if (bonusRoll < 0.72) {
        collectibles.push(this.makeCollectible('eggplant', safeLane, midZ, 0.18));
      } else {
        collectibles.push(this.makeCollectible('fish', safeLane, midZ, 0.9));
      }
    }

    this.lastSafeLane = safeLane;
    this.nextObstacleDist = distance + totalGap;
  }

  private pickFairSafeLane(phase: DifficultyPhase): Lane {
    if (phase === 1) {
      // Gentle adjacent steps during calm intro
      if (this.lastSafeLane === 0) return Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1;
      return Math.random() < 0.5 ? 0 : this.lastSafeLane;
    }
    const r = Math.random();
    if (this.lastSafeLane === 0) {
      return r < 0.34 ? -1 : r < 0.68 ? 1 : 0;
    }
    if (r < 0.32) return this.lastSafeLane;
    if (r < 0.82) return 0;
    return (this.lastSafeLane * -1) as Lane;
  }
}
