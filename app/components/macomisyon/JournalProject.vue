<script setup>
import GameIcon from './GameIcon.vue'

const { projectLink, interact } = useMacomisyonTracking()
defineProps({
  project: { type: Object, required: true },
  heading: { type: String, required: true },
  situation: { type: String, default: '' },
  completed: { type: Number, default: null },
  missions: { type: Array, required: true },
})

const statuses = {
  completed: 'Accomplie',
  blocked: 'Verrouillée',
  active: 'En cours',
  open: 'En cours',
  upcoming: 'À venir',
}
</script>

<template>
  <section class="journal-project">
    <h2>{{ project.title }}</h2>
    <p v-if="project.lead"><strong>{{ project.lead }}</strong></p>
    <p>{{ project.description }}</p>
    <p v-if="project.story">{{ project.story }}</p>
    <slot name="intro" />
    <div class="depot-status">
      <div>
        <h3>{{ heading }}</h3>
        <p v-if="situation">{{ situation }}</p>
      </div>
      <span v-if="completed !== null" class="depot-repair-count">
        <b>{{ completed }}</b>
        <span>/ {{ missions.filter(mission => mission.role !== 'bonus').length }}</span>
        <span class="depot-sr-only">Komisyon principales accomplies</span>
      </span>
    </div>
    <template v-for="(mission, index) in missions" :key="mission.id">
      <p v-if="!mission.status" class="static-entry">
        <strong>{{ mission.title }}</strong> {{ mission.subtitle }}
      </p>
      <details v-else :data-state="mission.status" @toggle="$event.currentTarget.open && interact('step', mission.id)">
        <summary>
          <span class="entry">
            <span class="stamp" aria-hidden="true">
              <GameIcon v-if="mission.status === 'completed'" name="check" />
              <GameIcon v-else-if="mission.status === 'blocked'" name="lock" />
              <template v-else>{{ mission.code ?? mission.number ?? index + 1 }}</template>
            </span>
            <span>
              <strong>{{ mission.title }}</strong>
              <small v-if="mission.subtitle">{{ mission.subtitle }}</small>
              <small v-if="mission.status">
                <template v-if="mission.role === 'bonus'">Bonus · </template>{{ statuses[mission.status] }}
              </small>
            </span>
            <GameIcon class="expand" name="arrow" :size="18" />
          </span>
          <span v-if="mission.goal" class="meter">
            <span class="depot-gauge" aria-hidden="true"><span :style="{ transform: 'scaleX(' + Math.min(mission.count / mission.goal, 1) + ')' }" /></span>
            <span><b>{{ mission.count }} / {{ mission.goal }}</b> {{ mission.unit }}</span>
          </span>
        </summary>
        <p>{{ mission.description }}</p>
        <p v-if="mission.effect">{{ mission.effect }}</p>
        <slot name="mission" :mission="mission" />
      </details>
    </template>
    <a v-if="project.url" v-bind="projectLink(project.url, 'project')" class="depot-action" target="_blank" rel="noopener noreferrer">
      {{ project.action }}<GameIcon name="external" /><span class="depot-sr-only"> (nouvel onglet)</span>
    </a>
    <slot />
  </section>
</template>

<style scoped src="~/assets/css/macomisyon-interior.css" />
<style scoped>
.journal-project { color: var(--depot-ink); font-size: 15px; line-height: 1.55; overflow-wrap: anywhere; }
h2, h3, .entry strong, .stamp { font: 400 40px/1.05 Tanker, sans-serif; }
h3 { margin: 0; }
h2, p { margin: 0 0 12px; }
.depot-status { background: var(--depot-ink); color: var(--depot-sand); margin: 20px 0 0; padding: 14px; }
h3 { color: var(--depot-yellow); font-size: 26px; }
.journal-project .depot-status p, small, .meter { font-size: 13px; }
details, .static-entry { border-bottom: 1px solid #87977d; }
.static-entry { margin: 0; padding: 12px 4px; }
summary { display: block; cursor: pointer; min-height: 44px; padding: 15px 4px; }
summary::-webkit-details-marker { display: none; }
details[open] summary { margin-bottom: 12px; }
summary:hover { background: #1a302a0a; }
:is(summary, a):focus-visible { outline: 3px solid var(--depot-ink); outline-offset: 3px; }
.entry { display: grid; align-items: center; grid-template-columns: 32px 1fr auto; gap: 10px; }
.stamp { display: grid; place-items: center; height: 32px; font-size: 22px; background: var(--depot-ink); color: var(--depot-yellow); }
.entry strong { font-size: 24px; }
small { display: block; }
[open] .expand { transform: rotate(90deg); }
.meter { display: flex; flex-wrap: wrap-reverse; gap: 6px 12px; align-items: center; margin-top: 8px; font-variant-numeric: tabular-nums; }
.depot-gauge { flex: 1 0 56px; margin: 0; }
[data-state=completed] .stamp, [data-state=completed] .depot-gauge > span { background: var(--depot-mint); color: var(--depot-ink); }
.depot-action { margin-top: 20px; }
</style>
