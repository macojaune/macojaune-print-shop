import { stationFor, weapons } from './model.js'

export const scoloProject = {
  title: 'Scolo · BÈT a milpat',
  description: 'À force de croiser des scolos chez moi, j’ai fini par ouvrir les paris. Tu mises des ZIKAK sur la date de ma prochaine rencontre. La date la plus proche remporte les mises. En attendant, tu peux jouer aux mini-jeux directement sur Scolo.',
  action: 'Voir les paris sur Scolo',
}

export function scoloGames(feed, state) {
  const games = new Map(feed?.games.map(game => [stationFor(game.id), game]))
  const stations = [...weapons]
  if (games.has('secret') && state?.completed.includes('secret')) {
    stations.push({ id: 'secret', label: games.get('secret').label, room: 'Le placard' })
  }
  return stations.map(({ id, label, room }) => {
    const unlocked = state?.completed.includes(id) ?? null
    return {
      id, label, room, unlocked,
      game: unlocked ? games.get(id) : null,
      play: 'Jouer ' + (id === 'sandale' ? 'à la ' : 'au ') + label.toLowerCase(),
    }
  })
}
