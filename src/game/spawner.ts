import { SeededRng } from './prng';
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

export const BASE_START_SPEED = 17.0;
export const MAX_RUN_SPEED = 34.0;
export const MAX_BOOST_SPEED = 41.0;

/**
 * Human-playable asymptotic speed curve:
 * - Welcoming opening (~17.0 -> 21.5 m/s over first 10s)
 * - Smoothly approaches MAX_RUN_SPEED (34.0 m/s) so every obstacle
 *   stays readable for >= 1.5s from z=52 (and >= 3.1s from horizon) even at 5,000m+!
 * - Difficulty scales via smarter obstacle patterns, NOT hyperspeed.
 */
export function computeBaseSpeed(distance: number, runTime = 0): number {
  const openingRamp = Math.min(4.5, runTime * 0.45);
  const dProgress = Math.max(0, distance - 160);
  const curveRamp = 12.5 * (1 - Math.exp(-dProgress / 1100));
  return Math.min(MAX_RUN_SPEED, BASE_START_SPEED + openingRamp + curveRamp);
}

export function getDifficultyPhase(distance: number, runTime: number): DifficultyPhase {
  if (distance < 160 && runTime < 10) return 1;
  if (distance < 460 && runTime < 28) return 2;
  return 3;
}

export class Spawner {
  private nextId = 1;
  private nextObstacleDist = 38;
  private lastSafeLane: Lane = 0;
  private distSinceHummus = 0;
  private nextHummusInterval = 185;
  private distSinceBeans = 0;
  private nextBeansInterval = 225;
  private rowCount = 0;
  private rng: SeededRng | null = null;

  private rand(): number {
    return this.rng ? this.rng.next() : Math.random();
  }

  private pickItem<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.rand() * arr.length)];
  }

  private pickRange(min: number, max: number): number {
    return min + this.rand() * (max - min);
  }

  private shuffleArr<T>(items: T[]): T[] {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  public reset(seed?: string): void {
    this.rng = seed ? new SeededRng(seed) : null;
    this.nextId = 1;
    this.nextObstacleDist = 38;
    this.lastSafeLane = 0;
    this.distSinceHummus = 0;
    this.nextHummusInterval = this.pickRange(165, 235);
    this.distSinceBeans = 0;
    this.nextBeansInterval = this.pickRange(195, 265);
    this.rowCount = 0;
  }

  public syncDistance(distance: number): void {
    this.nextObstacleDist = distance + 34;
    this.distSinceHummus = 0;
    this.distSinceBeans = 0;
  }

  public seedOpening(collectibles: CollectibleEntity[]): void {
    // Welcoming opening: 3 ground bananas -> 3 ground coins -> unmistakable parabolic aerial fish jump arc!
    for (let i = 0; i < 3; i++) {
      collectibles.push(this.makeCollectible('banana', 0, 22 + i * 3.0, 0.14));
    }
    for (let i = 0; i < 3; i++) {
      collectibles.push(this.makeCollectible('coin', 0, 35 + i * 3.0, 0.16));
    }
    collectibles.push(this.makeCollectible('banana', 0, 48.5, 1.02));
    collectibles.push(this.makeCollectible('fish', 0, 52.0, 1.62));
    collectibles.push(this.makeCollectible('banana', 0, 55.5, 1.02));
  }

  private makeObstacle(kind: ObstacleKind, lane: Lane, z: number): ObstacleEntity {
    const variant = Math.floor(this.rand() * 3) as ObstacleVariant;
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
      bobPhase: this.rand() * Math.PI * 2,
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
    collectibles: CollectibleEntity[],
    goldenRushActive = false,
    canSpawnBoost = true,
    canSpawnHummus = true,
    goldenFishBonusChance = 0
  ): void {
    this.distSinceHummus += deltaDist;
    this.distSinceBeans += deltaDist;

    if (distance < this.nextObstacleDist) {
      return;
    }

    const activeCollectibles = collectibles.filter((c) => !c.collected && c.z > 0).length;

    if (goldenRushActive) {
      // Bonus Golden Fish Rush — still interactive with 1 low hurdle and elevated golden fish arc!
      this.rowCount++;
      const hurdleLane = LANES[this.rowCount % 3];
      const coinLane = LANES[(this.rowCount + 1) % 3];
      obstacles.push(this.makeObstacle('low', hurdleLane, SPAWN_Z));
      collectibles.push(this.makeCollectible('fish', hurdleLane, SPAWN_Z - 3.0, 1.24, true));
      collectibles.push(this.makeCollectible('fish', hurdleLane, SPAWN_Z, 1.50, true));
      collectibles.push(this.makeCollectible('fish', hurdleLane, SPAWN_Z + 3.0, 1.24, true));
      if (activeCollectibles < 12) {
        collectibles.push(this.makeCollectible('coin', coinLane, SPAWN_Z - 2.4, 0.16));
        collectibles.push(this.makeCollectible('coin', coinLane, SPAWN_Z + 2.4, 0.16));
      }
      this.nextObstacleDist = distance + Math.max(24, baseSpeed * 0.88);
      return;
    }

    this.rowCount++;
    const phase = getDifficultyPhase(distance, runTime);

    // STRICT 3-lane fairness: NEVER block all 3 lanes with impassable full blockers!
    const safeLane: Lane = this.pickFairSafeLane(phase);
    const otherLanes = this.shuffleArr(LANES.filter((l) => l !== safeLane));
    const blockedObstacles: Array<{ lane: Lane; kind: ObstacleKind }> = [];
    let extraGapZ = 0;
    let nextSafeLane: Lane = safeLane;
    let safeLaneHasHurdle = false;

    if (phase === 1) {
      if (this.rowCount <= 3) {
        // Calm intro: 1 simple low or high obstacle
        const kind: ObstacleKind = this.rowCount % 2 === 1 ? 'low' : 'high';
        blockedObstacles.push({ lane: otherLanes[0], kind });
      } else {
        const count = this.rand() < 0.45 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const kind: ObstacleKind = i === 0 ? this.pickItem(['low', 'high'] as const) : this.pickItem(['low', 'high', 'full'] as const);
          blockedObstacles.push({ lane: otherLanes[i], kind });
        }
      }
    } else if (phase === 2) {
      const patternRoll = this.rand();
      if (patternRoll < 0.30) {
        // Skill Gate: 2 full blockers + 1 playable jump-over or slide-under in safe lane
        blockedObstacles.push({ lane: otherLanes[0], kind: 'full' });
        blockedObstacles.push({ lane: otherLanes[1], kind: 'full' });
        const gateKind: ObstacleKind = this.rand() < 0.55 ? 'low' : 'high';
        blockedObstacles.push({ lane: safeLane, kind: gateKind });
        safeLaneHasHurdle = true;
      } else if (patternRoll < 0.50) {
        // Staggered Weave: 2 blockers now, then a spaced follow-up on safeLane forcing a lateral weave
        blockedObstacles.push({ lane: otherLanes[0], kind: 'full' });
        blockedObstacles.push({ lane: otherLanes[1], kind: this.pickItem(['low', 'high'] as const) });
        const staggerZ = Math.max(20, baseSpeed * 0.78);
        const followKind: ObstacleKind = this.pickItem(['low', 'high', 'full'] as const);
        obstacles.push(this.makeObstacle(followKind, safeLane, SPAWN_Z + staggerZ));
        const adjChoices = LANES.filter((l) => l !== safeLane && Math.abs(l - safeLane) === 1);
        nextSafeLane = this.pickItem(adjChoices);
        extraGapZ = staggerZ;
      } else {
        // Standard 2-obstacle row leaving 1 completely open lane
        blockedObstacles.push({ lane: otherLanes[0], kind: 'full' });
        blockedObstacles.push({ lane: otherLanes[1], kind: this.pickItem(['low', 'high'] as const) });
      }
    } else {
      const patternRoll = this.rand();
      if (patternRoll < 0.45) {
        // Intense Skill Gate: 2 full blockers + mandatory Jump/Slide gate
        blockedObstacles.push({ lane: otherLanes[0], kind: 'full' });
        blockedObstacles.push({ lane: otherLanes[1], kind: 'full' });
        const gateKind: ObstacleKind = this.rand() < 0.52 ? 'low' : 'high';
        blockedObstacles.push({ lane: safeLane, kind: gateKind });
        safeLaneHasHurdle = true;
      } else if (patternRoll < 0.75) {
        // Intense Staggered Weave sequence
        blockedObstacles.push({ lane: otherLanes[0], kind: 'full' });
        blockedObstacles.push({ lane: otherLanes[1], kind: this.pickItem(['full', 'low', 'high'] as const) });
        const staggerZ = Math.max(19, baseSpeed * 0.74);
        const followKind: ObstacleKind = this.pickItem(['low', 'high', 'full'] as const);
        obstacles.push(this.makeObstacle(followKind, safeLane, SPAWN_Z + staggerZ));
        const adjChoices = LANES.filter((l) => l !== safeLane && Math.abs(l - safeLane) === 1);
        nextSafeLane = this.pickItem(adjChoices);
        extraGapZ = staggerZ;
      } else {
        // Classic 2-obstacle row with open safe lane
        blockedObstacles.push({ lane: otherLanes[0], kind: this.pickItem(['full', 'low', 'high'] as const) });
        blockedObstacles.push({ lane: otherLanes[1], kind: this.pickItem(['full', 'low', 'high'] as const) });
      }
    }

    for (const item of blockedObstacles) {
      obstacles.push(this.makeObstacle(item.kind, item.lane, SPAWN_Z));
    }

    // Guiding parabolic aerial fish arcs over low hurdles & compact ground slide trails
    let placedSpecial = false;
    if (activeCollectibles < 12) {
      for (const item of blockedObstacles) {
        if (item.kind === 'low' && this.rand() < 0.74) {
          const arcRoll = this.rand();
          if (arcRoll < 0.25) {
            // 3-fish parabolic rainbow jump arc over the hurdle (1.15 - 1.55 band)
            collectibles.push(this.makeCollectible('fish', item.lane, SPAWN_Z - 2.8, 1.24, this.rand() < goldenFishBonusChance));
            collectibles.push(this.makeCollectible('fish', item.lane, SPAWN_Z, 1.50, this.rand() < goldenFishBonusChance));
            collectibles.push(this.makeCollectible('fish', item.lane, SPAWN_Z + 2.8, 1.24, this.rand() < goldenFishBonusChance));
            placedSpecial = true;
          } else {
            const arcOffsets = [-5.6, -2.8, 0, 2.8, 5.6];
            const arcHeights = [0.34, 1.05, 1.48, 1.05, 0.34];
            const useCoins = this.rand() < 0.35;
            arcOffsets.forEach((dz, idx) => {
              const isPeakFish = idx === 2 && !placedSpecial && this.rand() < 0.65;
              if (isPeakFish) {
                collectibles.push(
                  this.makeCollectible('fish', item.lane, SPAWN_Z + dz, 1.48, this.rand() < goldenFishBonusChance)
                );
                placedSpecial = true;
              } else {
                collectibles.push(
                  this.makeCollectible(useCoins ? 'coin' : 'banana', item.lane, SPAWN_Z + dz, arcHeights[idx])
                );
              }
            });
          }
          break; // keep screen uncluttered: max 1 arc per row!
        } else if (item.kind === 'high' && this.rand() < 0.52 && activeCollectibles < 10) {
          const lineKind: RunCollectibleKind = this.rand() < 0.42 ? 'coin' : 'banana';
          for (const dz of [-3.0, 0, 3.0]) {
            collectibles.push(this.makeCollectible(lineKind, item.lane, SPAWN_Z + dz, 0.12));
          }
          break;
        }
      }
    }

    // Safe lane rewards — skip when safeLane already carries a hurdle or screen is near item cap
    const shouldSpawnBeans =
      canSpawnBoost && !turboActive && this.distSinceBeans >= this.nextBeansInterval;
    const shouldSpawnHummus =
      canSpawnBoost && canSpawnHummus && !hasShield && this.distSinceHummus >= this.nextHummusInterval;

    if (!safeLaneHasHurdle && extraGapZ === 0) {
      if (phase >= 2 && this.rand() < 0.08 && activeCollectibles < 10) {
        // Wooden Boost Ramp launching Leroy into a high sky ribbon (2.20 - 2.60)
        obstacles.push(this.makeObstacle('ramp', safeLane, SPAWN_Z));
        for (let i = 0; i < 4; i++) {
          collectibles.push(
            this.makeCollectible(
              i === 2 ? 'fish' : 'coin',
              safeLane,
              SPAWN_Z + 8 + i * 4.5,
              2.15 + Math.sin((i / 3) * Math.PI) * 0.45,
              i === 2
            )
          );
        }
      } else if (shouldSpawnBeans) {
        const isGolden = this.rand() < 0.06;
        collectibles.push(this.makeCollectible('beans', safeLane, SPAWN_Z, 0.18, isGolden));
        this.distSinceBeans = 0;
        this.nextBeansInterval = this.pickRange(220, 320);
      } else if (shouldSpawnHummus) {
        collectibles.push(this.makeCollectible('hummus', safeLane, SPAWN_Z, 0.18));
        this.distSinceHummus = 0;
        this.nextHummusInterval = this.pickRange(200, 285);
      } else if (activeCollectibles < 12) {
        const roll = this.rand();
        if (roll < 0.045 && phase >= 2 && canSpawnBoost) {
          const powerKind = this.pickItem(['hover_hummus', 'giant_banana', 'super_magnet'] as const);
          collectibles.push(this.makeCollectible(powerKind, safeLane, SPAWN_Z, 0.18));
        } else if (roll < 0.34) {
          const count = activeCollectibles >= 9 ? 2 : 3;
          const startZ = SPAWN_Z - ((count - 1) * 2.8) / 2;
          for (let i = 0; i < count; i++) {
            collectibles.push(this.makeCollectible('banana', safeLane, startZ + i * 2.8, 0.14));
          }
        } else if (roll < 0.62) {
          const count = activeCollectibles >= 9 ? 2 : 3;
          const startZ = SPAWN_Z - ((count - 1) * 2.6) / 2;
          for (let i = 0; i < count; i++) {
            collectibles.push(this.makeCollectible('coin', safeLane, startZ + i * 2.6, 0.16));
          }
        } else if (roll < 0.80) {
          collectibles.push(this.makeCollectible('eggplant', safeLane, SPAWN_Z, 0.18));
        } else {
          // Standalone parabolic aerial fish jump arc (1.15 - 1.55 catch band!)
          const fishGolden = this.rand() < goldenFishBonusChance;
          if (activeCollectibles < 9) {
            collectibles.push(this.makeCollectible('coin', safeLane, SPAWN_Z - 3.0, 1.0));
            collectibles.push(this.makeCollectible('fish', safeLane, SPAWN_Z, 1.42, fishGolden));
            collectibles.push(this.makeCollectible('coin', safeLane, SPAWN_Z + 3.0, 1.0));
          } else {
            collectibles.push(this.makeCollectible('fish', safeLane, SPAWN_Z, 1.42, fishGolden));
          }
        }
      }
    }

    // Spacious breathing-room longitudinal cadence scaled proportionally to speed
    const gapFactor = phase === 1 ? 1.28 : phase === 2 ? 1.12 : 1.02;
    const minGap = phase === 1 ? 28 : phase === 2 ? 26 : 25;
    const gapBase = Math.max(minGap, baseSpeed * gapFactor) + this.pickRange(2, 6);
    const laneJumpPenalty = Math.abs(safeLane - this.lastSafeLane) === 2 ? baseSpeed * 0.22 : 0;
    const totalGap = gapBase + laneJumpPenalty + extraGapZ;

    // Optional single mid-gap bonus only when pier has plenty of breathing room
    if (totalGap > 34 && activeCollectibles < 8 && this.rand() < 0.35) {
      const midZ = SPAWN_Z + extraGapZ + (gapBase * 0.5);
      if (this.rand() < 0.45) {
        collectibles.push(this.makeCollectible('eggplant', nextSafeLane, midZ, 0.16));
      } else {
        collectibles.push(
          this.makeCollectible('fish', nextSafeLane, midZ, 1.42, this.rand() < goldenFishBonusChance)
        );
      }
    }

    this.lastSafeLane = nextSafeLane;
    this.nextObstacleDist = distance + totalGap;
  }

  private pickFairSafeLane(phase: DifficultyPhase): Lane {
    if (phase === 1) {
      if (this.lastSafeLane === 0) return this.rand() < 0.5 ? 0 : this.rand() < 0.5 ? -1 : 1;
      return this.rand() < 0.5 ? 0 : this.lastSafeLane;
    }
    const r = this.rand();
    if (this.lastSafeLane === 0) {
      return r < 0.34 ? -1 : r < 0.68 ? 1 : 0;
    }
    if (r < 0.32) return this.lastSafeLane;
    if (r < 0.82) return 0;
    return (this.lastSafeLane * -1) as Lane;
  }
}
