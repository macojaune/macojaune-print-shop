import { missionsFor, statusFor } from './model.js'

export const depotProject = {
  title: 'QuiLivreOù',
  lead: 'Qui livre vraiment chez nous ?',
  description: 'Un catalogue de boutiques nourri par des expériences de commande. D’abord en Guadeloupe et en Martinique, pour savoir ce qui arrive vraiment à destination.',
  story: 'Ce Fenwick représente le projet. Quand les trois Komisyon sont accomplies, le chariot se relève, le rideau s’ouvre et les colis repartent.',
  url: 'https://quilivreou.marvinl.com',
  action: 'Ouvrir QuiLivreOù',
  waiting: 'Le compteur est prêt. L’étape sera validée dès que sa condition sera remplie.',
  locked: 'Étape verrouillée',
}

export function depotSituation(state) {
  return state.repaired ? 'Le dépôt reprend vie' : 'Dépôt Q à l’arrêt'
}

export function depotMissionDetails(mission, state) {
  const status = statusFor(mission.id, state)
  const count = state.counts[mission.id]
  if (status !== 'blocked') return { ...mission, status, count }

  const prerequisite = missionsFor(state).find(item => item.id === mission.requires)
  return {
    ...mission,
    status,
    count,
    title: depotProject.locked,
    description: state.active ? `Cette étape attend la mission « ${prerequisite.short} ».` : mission.hint,
    effect: count >= mission.goal ? depotProject.waiting : '',
  }
}
