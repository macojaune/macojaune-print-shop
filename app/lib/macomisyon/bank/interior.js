import { BANK_GOALS, bankMissions } from './model.js'

export const bankProject = {
  title: 'Memebank',
  url: 'https://memebank.marvinl.com/',
  action: 'Visiter Memebank',
  heading: 'Memebank sous pression',
  lead: 'La banque des mèmes.',
  description: 'Une institution beaucoup trop sérieuse pour ce qu’elle protège. Dans le coffre : des VHS, uniquement des VHS.',
  story: 'Le casse, c’est la diversion : on submerge les deux bureaux pendant que les archives deviennent accessibles. Les employés ont bien trop à classer pour regarder le coffre.',
  note: state => `Le rideau est levé. Le compteur affiche ${state.counts.curiosity} visites. Les deux bureaux progressent en parallèle. La bêta reste une décision distincte.`,
  betaRule: 'Formulaire reçu ≠ candidature retenue. Le coffre s’ouvre avec la bêta, après les premières invitations.',
  betaStatus: state => state.betaOpen ? 'Bêta ouverte.' : 'Bêta pas encore ouverte.',
}

function counter(id) {
  const { title, goal, label } = bankMissions.find(mission => mission.id === id)
  return { id, short: title, goal, unit: label.toLowerCase() }
}

export const bankSteps = [
  { ...counter('newsletter'), number: 1, icon: 'mail', title: 'Submerger le guichet', description: 'Le tube pneumatique livre les inscriptions au premier employé. Plus le courrier arrive, moins il regarde ailleurs.', effect: 'Les enveloppes s’empilent sur le comptoir, tombent au sol et attirent une file d’attente. Après l’objectif, la pile continue de monter.', action: 'Simuler une inscription newsletter' },
  { ...counter('applications'), number: 2, icon: 'file', title: 'Occuper le deuxième bureau', description: 'Chaque candidature rejoint le bureau du deuxième employé. Il tamponne. Il classe. Il perd de vue le coffre.', effect: 'Le tampon s’active, les dossiers envahissent le bureau et débordent après le quota. Reçu ne veut jamais dire admis.', action: 'Simuler un formulaire reçu' },
  { id: 'beta', number: 3, icon: 'tape', short: 'Le coffre VHS', title: 'Ouvrir les archives', goal: 1, unit: 'ouverture explicite', description: 'Pendant que les deux bureaux font diversion, la porte révèle le vrai trésor : des cassettes vidéo, rien que des cassettes.', effect: 'Le coffre pivote, le tapis se déroule et plusieurs VHS dégringolent sur le tapis et le sol. Les deux employés restent occupés à leur bureau.' },
]

export function countForStep(step, state) {
  return step.id === 'beta' ? Number(state.betaOpen) : state.counts[step.id]
}

export function statusForStep(step, state) {
  if (countForStep(step, state) >= step.goal) return 'completed'
  return step.id === 'beta' && !state.counts.admitted ? 'blocked' : 'active'
}

export function admissionsFor(state) {
  return [
    { label: bankMissions.find(mission => mission.id === 'applications').label, count: state.counts.applications },
    { label: 'Candidatures qualifiées', count: state.counts.qualified },
    { label: 'Invitations envoyées', count: state.counts.admitted },
  ]
}

export function bankSituation(state) {
  const { newsletter, applications } = state.counts
  if (state.betaOpen) return newsletter > BANK_GOALS.newsletter || applications > BANK_GOALS.applications ? 'Les bureaux débordent. Le coffre passe inaperçu.' : 'Les VHS sont accessibles. Les employés restent à leur bureau.'
  if (!newsletter && !applications) return 'Trois étapes pour détourner l’attention.'
  return newsletter + ' courriers · ' + applications + ' dossiers. La diversion prend forme.'
}
