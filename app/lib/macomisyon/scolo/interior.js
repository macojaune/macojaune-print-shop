import { weapons } from './model.js'

const site = 'https://scolo.marvinl.com/'
export const scoloProject = {
  title: 'Scolo · BÈT a milpat',
  description: 'Sur Scolo, la dernière rencontre avec un scolopendre détermine le jeu disponible : l’arme utilisée pour l’éliminer devient le mini-jeu. Ici, chaque arme utilisée libère une pièce… et les scolos se replient ailleurs.',
  action: 'Jouer sur Scolo',
  url: site + '#run',
  rankings: weapons.filter(weapon => ['sandale', 'coutelas'].includes(weapon.id))
    .map(weapon => ({ label: 'Classement ' + weapon.label, url: site + '?classement=' + weapon.id })),
  note: 'Digrain est à venir sur le site public.',
  objective: 'Chasser les scolos',
  rules: 'Chaque arme est validée par une vraie rencontre. L’arme utilisée décide du prochain mini-jeu.',
}

const situations = [
  'Les scolos ont pris la maison. Trois armes à essayer.',
  'Une pièce de libérée. Les scolos se sont repliés ailleurs.',
  'Plus qu’une pièce. Les cartons s’empilent.',
  'Ça suffit : tout est emballé, le camion attend.',
]
const upcoming = {
  sandale: 'Les scolos ont pris le canapé. Aucune sandale en vue.',
  coutelas: 'Le coutelas attend dans son emballage. Les scolos traînent sur le plan de travail.',
  digrain: 'La bombe de Digrain dort dans son carton. Les scolos se promènent sur la galerie.',
}
const done = {
  sandale: 'La sandale est accrochée au mur comme un trophée. Le salon est libre… pour l’instant.',
  coutelas: 'Le coutelas est planté au mur, au centre de la cible. La cuisine respire.',
  digrain: 'Un nuage de Digrain flotte encore sur la galerie. Plus un scolo à l’horizon.',
}

export function scoloHouse(state) {
  const missions = weapons.map(weapon => {
    const mission = { id: weapon.id, title: weapon.label, subtitle: weapon.room }
    if (!state) return { ...mission, status: null }
    const completed = state.completed.includes(weapon.id)
    return {
      ...mission,
      status: completed ? 'completed' : 'upcoming',
      description: completed ? done[weapon.id] : upcoming[weapon.id],
      effect: completed ? 'Utilisée contre un scolo : son mini-jeu est sorti.' : 'À venir : la prochaine élimination ' + weapon.with + ' sortira son mini-jeu.',
    }
  })
  if (!state) return { title: 'Rencontres Scolo indisponibles', missions }
  return {
    title: state.ready ? 'Ça suffit !' : 'Trop de scolos',
    situation: situations[state.completed.length],
    missions,
  }
}
