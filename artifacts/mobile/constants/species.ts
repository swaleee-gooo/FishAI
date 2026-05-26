export interface SpeciesSeasonRule {
  zones: string[];
  lures: string[];
  retrieve: string;
}

export interface SpeciesRule {
  id: string;
  nameFr: string;
  minSizeCm: number;
  activeMonths: number[];
  seasons: {
    spring: SpeciesSeasonRule;
    summer: SpeciesSeasonRule;
    autumn: SpeciesSeasonRule;
    winter: SpeciesSeasonRule;
  };
  temperatureRange: { min: number; max: number };
  optimalPressureTrend: 'stable' | 'rising' | 'falling';
}

export const SPECIES: Record<string, SpeciesRule> = {
  brochet: {
    id: 'brochet',
    nameFr: 'Brochet',
    minSizeCm: 50,
    activeMonths: [1, 2, 3, 9, 10, 11, 12],
    seasons: {
      spring: {
        zones: ['Bordures peu profondes', 'Herbiers', 'Baies abritées'],
        lures: ['Spinnerbait', 'Jerkbait', 'Shad souple'],
        retrieve: 'Lente a moyenne',
      },
      summer: {
        zones: ['Herbiers profonds', 'Zones ombragees', 'Cassures'],
        lures: ['Topwater (matin)', 'Spinnerbait', 'Shad'],
        retrieve: 'Matin et soiree privilegies',
      },
      autumn: {
        zones: ['Zones a poissons-fourrage', 'Cassures', 'Structures'],
        lures: ['Grand swimbait', 'Jerkbait', 'Spinnerbait'],
        retrieve: 'Couvrir l\'eau',
      },
      winter: {
        zones: ['Zones profondes', 'Structures immergees'],
        lures: ['Shad souple', 'Jerkbait suspending'],
        retrieve: 'Tres lente',
      },
    },
    temperatureRange: { min: 4, max: 24 },
    optimalPressureTrend: 'stable',
  },
  perche: {
    id: 'perche',
    nameFr: 'Perche',
    minSizeCm: 15,
    activeMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    seasons: {
      spring: {
        zones: ['Vegetation emergente', 'Bords'],
        lures: ['Petit shad', 'Leurre finesse', 'Dropshot'],
        retrieve: 'Lente',
      },
      summer: {
        zones: ['Structures profondes', 'Ombrage'],
        lures: ['Dropshot', 'Petit shad', 'Finesse'],
        retrieve: 'Lente a verticale',
      },
      autumn: {
        zones: ['Zones a ablettes', 'Surface'],
        lures: ['Shad 5-8cm', 'Spinner', 'Petit jerkbait'],
        retrieve: 'Rapide',
      },
      winter: {
        zones: ['Profondeurs', 'Structures'],
        lures: ['Dropshot', 'Jig'],
        retrieve: 'Tres lente',
      },
    },
    temperatureRange: { min: 8, max: 22 },
    optimalPressureTrend: 'stable',
  },
  sandre: {
    id: 'sandre',
    nameFr: 'Sandre',
    minSizeCm: 40,
    activeMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    seasons: {
      spring: {
        zones: ['Cassures', 'Structures immergees', 'Fond'],
        lures: ['Shad souple', 'Jig'],
        retrieve: 'Lente pres du fond',
      },
      summer: {
        zones: ['Profondeurs nocturnes', 'Structures'],
        lures: ['Shad naturel', 'Dropshot'],
        retrieve: 'Soiree et nuit',
      },
      autumn: {
        zones: ['Courants', 'Bords profonds'],
        lures: ['Shad 10-12cm', 'Crankbait profond'],
        retrieve: 'Lente a moyenne',
      },
      winter: {
        zones: ['Fonds profonds', 'Structures'],
        lures: ['Shad souple naturel'],
        retrieve: 'Tres lente',
      },
    },
    temperatureRange: { min: 2, max: 20 },
    optimalPressureTrend: 'stable',
  },
  truite: {
    id: 'truite',
    nameFr: 'Truite',
    minSizeCm: 23,
    activeMonths: [3, 4, 5, 6, 7, 8, 9, 10, 11],
    seasons: {
      spring: {
        zones: ['Courants moderes', 'Bordures herbeuses'],
        lures: ['Cuillere tournante', 'Leurre souple fin'],
        retrieve: 'Lente avec courant',
      },
      summer: {
        zones: ['Zones fraiches', 'Sources', 'Ombrage'],
        lures: ['Seche (mouche)', 'Streamer'],
        retrieve: 'Matin et soiree uniquement',
      },
      autumn: {
        zones: ['Pools profonds', 'Courants'],
        lures: ['Cuillere', 'Leurre colore'],
        retrieve: 'Variable',
      },
      winter: {
        zones: ['Profonds', 'Eaux calmes'],
        lures: ['Leurre souple naturel'],
        retrieve: 'Tres lente',
      },
    },
    temperatureRange: { min: 4, max: 18 },
    optimalPressureTrend: 'rising',
  },
};

export const SPECIES_LIST = Object.values(SPECIES);
export type SpeciesId = keyof typeof SPECIES;
