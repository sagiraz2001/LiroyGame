import { CollectibleEntity, CollectibleKind, Lane, ObstacleEntity, ObstacleKind, ObstacleVariant } from './types';

const LANES: readonly Lane[] = [-1, 0, 1];
const SPAWN_Z = 108;

export function computeBaseSpeed(distance: number): number {
  return Math.min(54, 24 + distance * 0.018);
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
  private nextObstacleDist = 26;
  private lastSafeLane: Lane = 0;
  private distSinceHummus = 0;
  private nextHummusInterval = 115;
  private distSinceBeans = 0;
  private nextBeansInterval = 72;
  private rowCount = 0;

  public reset(): void {
    this.nextId = 1;
    this.nextObstacleDist = 28;
    this.lastSafeLane = 0;
    this.distSinceHummus = 0;
    this.nextHummusInterval = randomRange(100, 145);
    this.distSinceBeans = 0;
    this.nextBeansInterval = randomRange(62, 92);
    this.rowCount = 0;
  }

  public seedOpening(collectibles: CollectibleEntity[]): void {
    // Welcoming line of bananas right ahead so the player gets instant gratification!
    for (let i = 0; i < 4; i++) {
      collectibles.push(this.makeCollectible('banana', 0, 26 + i * 3.1, 0.14));
    }
    // Fun elevated fish shortly after on the center lane
    collectibles.push(this.makeCollectible('fish', 0, 44, 0.82));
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
    kind: CollectibleKind,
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

    // Guaranteed completely clear lane on EVERY row
    const safeLane: Lane = this.pickFairSafeLane();
    const otherLanes = shuffle(LANES.filter((l) => l !== safeLane));

    const blockedObstacles: Array<{ lane: Lane; kind: ObstacleKind }> = [];

    if (distance < 95) {
      // Early welcoming section: 1 obstacle per row cycling low/high/full
      const cycle: ObstacleKind[] = ['low', 'full', 'high'];
      const kind = cycle[(this.rowCount - 1) % cycle.length];
      // Put early obstacle on non-safe lane, or occasionally right on lastSafeLane for low/high
      const lane = otherLanes[0];
      blockedObstacles.push({ lane, kind });
    } else if (distance < 380) {
      // Mid progression: 1 or 2 obstacles, always keeping safeLane completely open
      const count = Math.random() < 0.62 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const lane = otherLanes[i];
        let kind: ObstacleKind;
        if (i === 0) {
          kind = randomItem(['low', 'high', 'full'] as const);
        } else {
          // Never overwhelm early with 2 full walls constantly
          kind = Math.random() < 0.35 ? 'full' : randomItem(['low', 'high'] as const);
        }
        blockedObstacles.push({ lane, kind });
      }
    } else {
      // Fast exciting late game: 2 obstacles per row, STILL always 1 guaranteed open lane
      for (let i = 0; i < 2; i++) {
        const lane = otherLanes[i];
        const kind = randomItem(['low', 'high', 'full', 'full'] as const);
        blockedObstacles.push({ lane, kind });
      }
    }

    // Spawn the obstacles for this row
    for (const item of blockedObstacles) {
      obstacles.push(this.makeObstacle(item.kind, item.lane, SPAWN_Z));
    }

    // Add exciting banana arcs over low obstacles or slide guides under high obstacles!
    let placedSpecialOnObstacle = false;
    for (const item of blockedObstacles) {
      if (item.kind === 'low' && Math.random() < 0.65) {
        const arcHeights = [0.22, 0.68, 0.96, 0.68, 0.22];
        const arcOffsets = [-5.2, -2.6, 0, 2.6, 5.2];
        arcOffsets.forEach((dz, idx) => {
          // Chance to place an awesome mid-air fish at the peak of the jump arc!
          const isPeakFish = idx === 2 && !placedSpecialOnObstacle && Math.random() < 0.52;
          if (isPeakFish) {
            collectibles.push(this.makeCollectible('fish', item.lane, SPAWN_Z + dz, 0.96));
            placedSpecialOnObstacle = true;
          } else {
            collectibles.push(this.makeCollectible('banana', item.lane, SPAWN_Z + dz, arcHeights[idx]));
          }
        });
      } else if (item.kind === 'high' && Math.random() < 0.58) {
        for (const dz of [-3.4, 0, 3.4]) {
          collectibles.push(this.makeCollectible('banana', item.lane, SPAWN_Z + dz, 0.12));
        }
      }
    }

    // Populate safe lane with collectibles (power-ups, bananas, eggplants, mid-air fish)
    const shouldSpawnHummus =
      this.distSinceHummus >= this.nextHummusInterval && (!hasShield || this.distSinceHummus >= 220);
    const shouldSpawnBeans =
      !turboActive && this.distSinceBeans >= this.nextBeansInterval;

    if (shouldSpawnBeans) {
      const isGolden = Math.random() < 0.16;
      collectibles.push(this.makeCollectible('beans', safeLane, SPAWN_Z, 0.22, isGolden));
      this.distSinceBeans = 0;
      this.nextBeansInterval = randomRange(90, 138);
    } else if (shouldSpawnHummus) {
      collectibles.push(this.makeCollectible('hummus', safeLane, SPAWN_Z, 0.22));
      this.distSinceHummus = 0;
      this.nextHummusInterval = hasShield ? randomRange(175, 230) : randomRange(135, 195);
    } else {
      const roll = Math.random();
      if (roll < 0.5) {
        // Banana line along the safe lane
        const count = 3 + Math.floor(Math.random() * 3);
        const startZ = SPAWN_Z - ((count - 1) * 2.5) / 2;
        for (let i = 0; i < count; i++) {
          collectibles.push(this.makeCollectible('banana', safeLane, startZ + i * 2.5, 0.14));
        }
      } else if (roll < 0.74) {
        // Juicy eggplant bonus with flanking bananas
        collectibles.push(this.makeCollectible('banana', safeLane, SPAWN_Z - 3.0, 0.14));
        collectibles.push(this.makeCollectible('eggplant', safeLane, SPAWN_Z, 0.2));
        collectibles.push(this.makeCollectible('banana', safeLane, SPAWN_Z + 3.0, 0.14));
      } else {
        // Elevated mid-air fish inviting Leroy to jump and fish!
        collectibles.push(this.makeCollectible('fish', safeLane, SPAWN_Z, 0.84));
      }
    }

    // Also occasionally place a bonus eggplant on the safe gap leading into the next row
    const gapBase = Math.max(17, baseSpeed * 0.72) + randomRange(0, 4.8);
    const laneJumpPenalty = Math.abs(safeLane - this.lastSafeLane) === 2 ? baseSpeed * 0.16 : 0;
    const totalGap = gapBase + laneJumpPenalty;

    if (totalGap > 21 && Math.random() < 0.42) {
      const midZ = SPAWN_Z + totalGap * 0.48;
      const bonusKind: CollectibleKind = Math.random() < 0.58 ? 'eggplant' : 'fish';
      const bonusY = bonusKind === 'fish' ? 0.82 : 0.16;
      collectibles.push(this.makeCollectible(bonusKind, safeLane, midZ, bonusY));
    }

    this.lastSafeLane = safeLane;
    this.nextObstacleDist = distance + totalGap;
  }

  private pickFairSafeLane(): Lane {
    // Bias toward staying or moving 1 lane; occasionally allow 2-lane jump with extra gap
    const r = Math.random();
    if (this.lastSafeLane === 0) {
      return r < 0.34 ? -1 : r < 0.68 ? 1 : 0;
    }
    if (r < 0.32) return this.lastSafeLane;
    if (r < 0.82) return 0;
    return (this.lastSafeLane * -1) as Lane;
  }
}
