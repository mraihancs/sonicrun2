import type { CityTimeOfDay, CityWeather } from './types';

export type SummonCategory =
  | 'vehicle'
  | 'creature'
  | 'structure'
  | 'collectible'
  | 'prop'
  | 'fx';

export type SummonShape =
  | 'car'
  | 'rocket'
  | 'ufo'
  | 'dragon'
  | 'yeti'
  | 'robot'
  | 'tower'
  | 'ramp'
  | 'fountain'
  | 'tree'
  | 'ring_burst'
  | 'portal'
  | 'meteor'
  | 'pyramid'
  | 'sculpture';

export type SummonBehavior =
  | 'static'
  | 'orbit'
  | 'roam'
  | 'bounce'
  | 'spin'
  | 'fly'
  | 'follow';

export interface PhoneSummonBlueprint {
  category: SummonCategory;
  shape: SummonShape;
  label: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  scale: number;
  count: number;
  behavior: SummonBehavior;
  rideable?: boolean;
}

export interface PhoneWorldAction {
  timeOfDay?: CityTimeOfDay;
  weather?: CityWeather;
  gravityMultiplier?: number;
  speedMultiplier?: number;
  playerScale?: number;
  clearSpawned?: boolean;
  giveRings?: number;
  teleportHeight?: number;
  explosionBurst?: boolean;
  dismountVehicle?: boolean;
}

export interface PhoneExecutionResult {
  reply: string;
  summons: PhoneSummonBlueprint[];
  worldAction?: PhoneWorldAction;
  source?: 'ai' | 'local';
}

const COLOR_KEYWORDS: Record<string, string> = {
  red: '#ef4444',
  crimson: '#dc2626',
  blue: '#3b82f6',
  cyan: '#06b6d4',
  gold: '#facc15',
  golden: '#facc15',
  yellow: '#eab308',
  green: '#22c55e',
  emerald: '#10b981',
  purple: '#a855f7',
  violet: '#8b5cf6',
  magenta: '#ec4899',
  pink: '#f472b6',
  orange: '#f97316',
  white: '#f8fafc',
  black: '#1e293b',
  dark: '#0f172a',
  silver: '#cbd5e1',
  neon: '#22d3ee',
  ice: '#7dd3fc',
  fire: '#fb923c',
};

function extractColor(text: string, fallback: string): string {
  const words = text.toLowerCase().split(/\W+/);
  for (const w of words) {
    if (COLOR_KEYWORDS[w]) return COLOR_KEYWORDS[w];
  }
  return fallback;
}

function extractCount(text: string, fallback = 1, max = 12): number {
  const match = text.match(/\b(\d{1,2})\b/);
  if (!match) return fallback;
  const n = Number.parseInt(match[1], 10);
  if (Number.isNaN(n) || n < 1) return fallback;
  return Math.min(max, n);
}

function extractScale(text: string): number {
  if (/\b(giant|huge|massive|mega|colossal|enormous)\b/i.test(text)) return 2.3;
  if (/\b(big|large|tall)\b/i.test(text)) return 1.55;
  if (/\b(tiny|mini|small|little)\b/i.test(text)) return 0.65;
  return 1.0;
}

export const FREE_RUN_QUICK_CHIPS = [
  { label: 'Sports Car', command: 'spawn a red sports car' },
  { label: 'Golden Dragon', command: 'summon a giant golden dragon' },
  { label: 'Night + Rain', command: 'make it night and rain' },
  { label: 'Ring Shower', command: 'drop 12 golden rings' },
  { label: 'Moon Gravity', command: 'low gravity and super speed' },
  { label: 'UFO Fleet', command: 'spawn 3 hovering ufos' },
] as const;

/**
 * Deterministic instant command interpreter for built-in quick actions, offline testing,
 * and reliable fallback if the AI service is unconfigured.
 */
export function parseLocalPhoneCommand(rawInput: string): PhoneExecutionResult | null {
  const text = rawInput.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  const worldAction: PhoneWorldAction = {};
  const summons: PhoneSummonBlueprint[] = [];
  const scale = extractScale(lower);
  const count = extractCount(lower, 1, 16);

  // Environment & time commands
  if (/\b(night|midnight|dark)\b/.test(lower)) worldAction.timeOfDay = 'night';
  else if (/\b(sunset|dusk|evening|golden hour)\b/.test(lower)) worldAction.timeOfDay = 'sunset';
  else if (/\b(neon|cyber|cyberpunk|synthwave)\b/.test(lower)) worldAction.timeOfDay = 'neon';
  else if (/\b(day|daytime|morning|sunny|noon)\b/.test(lower)) worldAction.timeOfDay = 'day';

  // Weather commands
  if (/\b(rain|storm|drizzle)\b/.test(lower)) worldAction.weather = 'rain';
  else if (/\b(snow|blizzard|winter)\b/.test(lower)) worldAction.weather = 'snow';
  else if (/\b(meteor|meteors|shooting star)\b/.test(lower)) worldAction.weather = 'meteor_shower';
  else if (/\b(clear weather|clear sky|stop rain|stop snow|sunny)\b/.test(lower)) worldAction.weather = 'clear';

  // Player physics & actions
  if (/\b(low gravity|moon gravity|float|zero g|antigravity)\b/.test(lower)) {
    worldAction.gravityMultiplier = 0.38;
  } else if (/\b(heavy gravity|high gravity)\b/.test(lower)) {
    worldAction.gravityMultiplier = 1.65;
  } else if (/\b(normal gravity|reset gravity)\b/.test(lower)) {
    worldAction.gravityMultiplier = 1.0;
  }

  if (/\b(super speed|hyper speed|fast|turbo|supersonic|speed boost)\b/.test(lower)) {
    worldAction.speedMultiplier = 1.85;
  } else if (/\b(normal speed|reset speed)\b/.test(lower)) {
    worldAction.speedMultiplier = 1.0;
  }

  if (/\b(giant me|grow|big player|mega sonic|mega shadow)\b/.test(lower)) {
    worldAction.playerScale = 1.9;
  } else if (/\b(shrink me|tiny player|mini me)\b/.test(lower)) {
    worldAction.playerScale = 0.55;
  } else if (/\b(normal size|reset size)\b/.test(lower)) {
    worldAction.playerScale = 1.0;
  }

  if (/\b(fly|launch|sky|teleport up|super jump|bounce up)\b/.test(lower)) {
    worldAction.teleportHeight = 14;
  }

  if (/\b(exit car|dismount|get out|walk|on foot)\b/.test(lower)) {
    worldAction.dismountVehicle = true;
  }

  if (/\b(clear all|clear city|reset city|delete all|clean up)\b/.test(lower)) {
    worldAction.clearSpawned = true;
    worldAction.gravityMultiplier = 1.0;
    worldAction.speedMultiplier = 1.0;
    worldAction.playerScale = 1.0;
    worldAction.dismountVehicle = true;
  }

  if (/\b(fireworks|explosion|boom|blast)\b/.test(lower)) {
    worldAction.explosionBurst = true;
  }

  // Spawnable entities
  if (/\b(cars?|sports cars?|supercars?|racecars?|vehicles?|trucks?|karts?)\b/.test(lower)) {
    summons.push({
      category: 'vehicle',
      shape: 'car',
      label: 'Turbo City Car',
      primaryColor: extractColor(lower, '#ef4444'),
      secondaryColor: '#0f172a',
      accentColor: '#38bdf8',
      scale,
      count: Math.min(4, count),
      behavior: 'static',
      rideable: true,
    });
  }
  if (/\b(rockets?|spaceships?|shuttles?)\b/.test(lower)) {
    summons.push({
      category: 'vehicle',
      shape: 'rocket',
      label: 'Orbital Rocket',
      primaryColor: extractColor(lower, '#f8fafc'),
      secondaryColor: '#ef4444',
      accentColor: '#38bdf8',
      scale,
      count: Math.min(3, count),
      behavior: 'fly',
      rideable: true,
    });
  }
  if (/\b(ufos?|saucers?|alien ships?)\b/.test(lower)) {
    summons.push({
      category: 'vehicle',
      shape: 'ufo',
      label: 'Hover UFO',
      primaryColor: extractColor(lower, '#38bdf8'),
      secondaryColor: '#334155',
      accentColor: '#22c55e',
      scale,
      count: Math.min(5, count),
      behavior: 'orbit',
      rideable: true,
    });
  }
  if (/\b(dragons?|wyverns?)\b/.test(lower)) {
    summons.push({
      category: 'creature',
      shape: 'dragon',
      label: 'Sky Dragon',
      primaryColor: extractColor(lower, '#facc15'),
      secondaryColor: '#dc2626',
      accentColor: '#fb923c',
      scale,
      count: Math.min(3, count),
      behavior: 'fly',
    });
  }
  if (/\b(yetis?|monsters?|beasts?|guardians?)\b/.test(lower)) {
    summons.push({
      category: 'creature',
      shape: 'yeti',
      label: 'City Yeti',
      primaryColor: extractColor(lower, '#f8fafc'),
      secondaryColor: '#7dd3fc',
      accentColor: '#ec4899',
      scale,
      count: Math.min(4, count),
      behavior: 'follow',
    });
  }
  if (/\b(robots?|mechs?|bots?|androids?)\b/.test(lower)) {
    summons.push({
      category: 'creature',
      shape: 'robot',
      label: 'City Mech',
      primaryColor: extractColor(lower, '#3b82f6'),
      secondaryColor: '#1e293b',
      accentColor: '#facc15',
      scale,
      count: Math.min(5, count),
      behavior: 'roam',
    });
  }
  if (/\b(rings?|coins?)\b/.test(lower)) {
    const ringCount = extractCount(lower, 10, 16);
    worldAction.giveRings = 0;
    summons.push({
      category: 'collectible',
      shape: 'ring_burst',
      label: 'Golden Rings',
      primaryColor: '#facc15',
      secondaryColor: '#f59e0b',
      accentColor: '#fef08a',
      scale: 1,
      count: ringCount,
      behavior: 'spin',
    });
  }
  if (/\b(pyramids?|monuments?)\b/.test(lower)) {
    summons.push({
      category: 'structure',
      shape: 'pyramid',
      label: 'Sun Pyramid',
      primaryColor: extractColor(lower, '#f59e0b'),
      secondaryColor: '#78350f',
      accentColor: '#38bdf8',
      scale,
      count: Math.min(2, count),
      behavior: 'static',
    });
  }
  if (/\b(towers?|skyscrapers?|castles?|buildings?)\b/.test(lower)) {
    summons.push({
      category: 'structure',
      shape: 'tower',
      label: 'Prism Tower',
      primaryColor: extractColor(lower, '#38bdf8'),
      secondaryColor: '#1e293b',
      accentColor: '#facc15',
      scale,
      count: Math.min(3, count),
      behavior: 'static',
    });
  }
  if (/\b(ramps?|jump pads?|loops?)\b/.test(lower)) {
    summons.push({
      category: 'structure',
      shape: 'ramp',
      label: 'Boost Ramp',
      primaryColor: extractColor(lower, '#facc15'),
      secondaryColor: '#0284c7',
      accentColor: '#ef4444',
      scale,
      count: Math.min(3, count),
      behavior: 'static',
    });
  }
  if (/\b(fountains?|statues?)\b/.test(lower)) {
    summons.push({
      category: 'structure',
      shape: 'fountain',
      label: 'Plaza Fountain',
      primaryColor: extractColor(lower, '#cbd5e1'),
      secondaryColor: '#38bdf8',
      accentColor: '#facc15',
      scale,
      count: 1,
      behavior: 'static',
    });
  }
  if (/\b(portals?|gates?|warps?)\b/.test(lower)) {
    summons.push({
      category: 'fx',
      shape: 'portal',
      label: 'Chaos Portal',
      primaryColor: extractColor(lower, '#a855f7'),
      secondaryColor: '#38bdf8',
      accentColor: '#facc15',
      scale,
      count: Math.min(2, count),
      behavior: 'spin',
    });
  }
  if (/\b(trees?|palms?|forest|park)\b/.test(lower)) {
    summons.push({
      category: 'prop',
      shape: 'tree',
      label: 'Palm Tree',
      primaryColor: '#22c55e',
      secondaryColor: '#92400e',
      accentColor: '#86efac',
      scale,
      count: Math.min(8, Math.max(1, count)),
      behavior: 'static',
    });
  }

  const hasWorldChange = Object.keys(worldAction).length > 0;
  if (summons.length === 0 && !hasWorldChange) {
    return null;
  }

  const parts: string[] = [];
  if (summons.length > 0) {
    parts.push(`Spawned ${summons.map((s) => (s.count > 1 ? `${s.count}x ${s.label}` : s.label)).join(', ')}`);
  }
  if (worldAction.timeOfDay) parts.push(`Sky set to ${worldAction.timeOfDay}`);
  if (worldAction.weather) parts.push(`Weather: ${worldAction.weather.replace('_', ' ')}`);
  if (worldAction.gravityMultiplier !== undefined) parts.push(`Gravity ${worldAction.gravityMultiplier}x`);
  if (worldAction.speedMultiplier !== undefined) parts.push(`Speed ${worldAction.speedMultiplier}x`);
  if (worldAction.playerScale !== undefined) parts.push(`Size ${worldAction.playerScale}x`);
  if (worldAction.teleportHeight) parts.push('Sky launch!');
  if (worldAction.clearSpawned) parts.push('Cleared city creations');
  if (worldAction.explosionBurst) parts.push('Fireworks launched');

  return {
    reply: parts.join(' · ') || 'Executed!',
    summons,
    worldAction,
    source: 'local',
  };
}
