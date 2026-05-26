export interface GearItem {
  id: string;
  name: string;
  category: 'lure' | 'technique' | 'accessory';
  speciesFit: string[];
}

export const GEAR_ITEMS: GearItem[] = [
  { id: 'spinnerbait', name: 'Spinnerbait', category: 'lure', speciesFit: ['brochet', 'perche'] },
  { id: 'shad_souple', name: 'Shad souple', category: 'lure', speciesFit: ['brochet', 'perche', 'sandre'] },
  { id: 'jerkbait', name: 'Jerkbait', category: 'lure', speciesFit: ['brochet'] },
  { id: 'crankbait', name: 'Crankbait', category: 'lure', speciesFit: ['brochet', 'perche'] },
  { id: 'topwater', name: 'Topwater', category: 'lure', speciesFit: ['brochet', 'perche'] },
  { id: 'dropshot', name: 'Dropshot', category: 'lure', speciesFit: ['perche', 'sandre'] },
  { id: 'finesse', name: 'Leurre finesse', category: 'lure', speciesFit: ['perche', 'sandre'] },
  { id: 'swimbait', name: 'Swimbait', category: 'lure', speciesFit: ['brochet'] },
  { id: 'cuillere', name: 'Cuillere tournante', category: 'lure', speciesFit: ['truite', 'perche'] },
  { id: 'chatterbait', name: 'Chatterbait', category: 'lure', speciesFit: ['brochet', 'perche'] },
  { id: 'vif', name: 'Vif (appat vivant)', category: 'technique', speciesFit: ['brochet', 'sandre'] },
  { id: 'feeder', name: 'Feeder', category: 'technique', speciesFit: ['carpe'] },
];

export const FISHING_MODES = [
  { id: 'bord', name: 'Bord' },
  { id: 'bateau', name: 'Bateau' },
  { id: 'float_tube', name: 'Float tube' },
  { id: 'kayak', name: 'Kayak' },
  { id: 'wading', name: 'Wading' },
];

export const EXPERIENCE_LEVELS = [
  { id: 'debutant', name: 'Debutant', description: 'Je decouvre la peche' },
  { id: 'intermediaire', name: 'Intermediaire', description: 'Je sors regulierement' },
  { id: 'avance', name: 'Avance', description: 'Pecheur experimente' },
];

export const FISHING_STYLES = [
  { id: 'carnassier', name: 'Carnassiers' },
  { id: 'truite', name: 'Truite' },
  { id: 'carpe', name: 'Carpe' },
  { id: 'mer', name: 'Peche en mer' },
  { id: 'coup', name: 'Peche au coup' },
];
