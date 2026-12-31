import { bankSite } from './bank/site.js'

// A place can link to a public site even while its interior is locked.
/**
 * @typedef {Object} Place
 * @property {string} id
 * @property {string} icon
 * @property {string} name
 * @property {string} description
 * @property {boolean} [available]
 * @property {string} [interior]
 * @property {string} [enterLabel]
 * @property {'discovery'|'external'} [kind]
 * @property {'selected'} [markerMode]
 * @property {string} [externalUrl]
 * @property {string} [externalLabel]
 * @property {string} [externalStatus]
 */

/** @type {Place[]} */
export const places = [
  {
    id: 'memebank', interior: 'bank', enterLabel: 'Entrer dans la banque', icon: 'bank', name: 'La banque',
    description: 'Va d’abord voir le site, puis reviens ici.',
    externalUrl: bankSite.url, externalLabel: bankSite.action, available: false,
  },
  { id: 'quilivreou', interior: 'depot-q', enterLabel: 'Entrer au dépôt', icon: 'parcel', name: 'Le hangar', description: 'Des colis attendent derrière la porte. Un gyrophare tourne encore. Tu peux entrer.', available: true },
  { id: 'shootareas', icon: 'camera', name: 'La maison sur l’eau', description: 'Une terrasse face à la mer. Derrière les vitres, on devine un studio. La porte est encore fermée.', available: false },
  { id: 'disquaire', icon: 'vinyl', name: 'Le disquaire', description: 'Un vinyle sur le toit. Il va falloir une sacrée platine. La boutique est fermée.', available: false },
  { id: 'zikak', icon: 'lock', name: 'L’atelier', description: 'De la lumière filtre sous le rideau. Quelque chose se prépare ici, mais il faudra revenir.', available: false },
  { id: 'kokolo', kind: 'discovery', markerMode: 'selected', icon: 'car', name: 'La voiture à l’écart', description: 'Une voiture garée à l’écart.' },
  { id: 'maggma-studio', kind: 'external', icon: 'volcano', name: 'MAGGMA Studio', description: 'Retrouve le studio sur son site.', externalUrl: 'https://maggma.studio/', externalLabel: 'Visiter le site du studio', externalStatus: 'Site du studio à découvrir' },
  {
    id: 'slop-ou-pwop', kind: 'external', icon: 'billboard', name: 'Slop ou Pwòp',
    description: 'Tu repères de l’IA sur les flyers et les menus des commerces d’ici ? Si tu réponds oui ou que tu hésites, vote « Pwòp » ou « Slop ».',
    externalUrl: 'https://slop.marvinl.com', externalLabel: 'Jouer à Slop ou Pwòp', externalStatus: 'Jeu de vote à découvrir',
  },
  { id: 'omasla', kind: 'discovery', icon: 'drum', name: 'La cour du Mas', description: 'Des tambours rangés, des costumes et des fanions. Les préparatifs se poursuivent dans la cour.', available: false },
  {
    id: 'scolo', interior: 'scolo', icon: 'arcade', name: 'La maison aux cartons',
    description: 'Une sandale par terre, un coutelas sur la table. Quelque chose file sous le canapé…',
    enterLabel: 'Entrer dans la maison', available: true,
  },
]

// Both views use the same clues, including the effects of completed missions.
export function describePlaces({ houseReady, depotRepaired, bankUnlocked, bankGoal, studioOpen, recordShopOpen }) {
  return places.map(place => {
    if (place.id === 'disquaire' && recordShopOpen) {
      return {
        ...place, available: true, interior: 'disquaire', enterLabel: 'Entrer chez le disquaire',
        description: 'Tu as vu la taille du vinyle sur le toit ? Entre fouiller dans les bacs. Les disques sont plus petits.',
      }
    }
    // Closed, this place has no interior at all, even for a direct link.
    if (place.id === 'shootareas' && studioOpen) {
      return {
        ...place, available: true, interior: 'studio', enterLabel: 'Entrer au studio',
        description: 'Une terrasse face à la mer. Derrière les vitres, un flash vient de partir et quelqu’un n’a pas du tout aimé. La porte est ouverte.',
      }
    }
    if (place.id === 'scolo' && houseReady) {
      return { ...place, description: 'Tous les cartons sont fermés. Un panneau « À louer » est planté dans la cour et le camion attend.' }
    }
    if (place.id === 'quilivreou' && depotRepaired) {
      return { ...place, description: 'Le gyrophare s’est éteint et la camionnette repart en livraison. Tu peux entrer.' }
    }
    if (place.id === 'memebank' && bankUnlocked) {
      return { ...place, available: true, description: 'Le rideau est levé. On entend un drôle de remue-ménage derrière le guichet. Entre pour découvrir ce qui se cache ici.' }
    }
    if (place.id === 'memebank' && bankGoal) {
      return { ...place, description: `${place.description} À ${bankGoal} visiteurs, le rideau se lève.` }
    }
    return place
  })
}

/** @param {Place} place */
export function placeStatus(place) {
  if (place.kind === 'discovery') return 'À découvrir sur la carte'
  if (place.kind === 'external') return place.externalStatus
  return place.available ? 'Une porte est ouverte' : 'Encore fermé'
}

export const journalPath = '/macomisyon/sans-carte'

// Only known interiors can be addressed. Keep their project names out of the URLs.
export function journalUrl(interior, list = places) {
  if (!interior || !list.some(place => place.interior === interior)) return journalPath
  return journalPath + '?lieu=' + (interior === 'scolo' ? 'maison' : interior)
}

export function journalPlace(list, lieu) {
  return list.find(place => place.interior && place.interior === (lieu === 'maison' ? 'scolo' : lieu))
}
