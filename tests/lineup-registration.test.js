import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ref } from 'vue';
import { participationTarget } from '../src/domain/participation-target.js';

const source = readFileSync(new URL('../src/pages/LineupsPage.vue', import.meta.url), 'utf8');
function form(snapshot) {
  let sent;
  const context = { busy: ref(false), dialogError: ref(''), registrationSnapshot: ref(null),
    eventId: ref('event'), disposed: false, participation: ref(null), readOnly: ref(false),
    registrationName: ref('外援'), registrationProfessionId: ref(1), registrationNote: ref(''),
    registrationAttempt: null, error: ref(''), notice: ref(''), members: ref([]),
    memberTab: ref(''), search: ref(''), professionId: ref(null), dialog: ref('registration'),
    participationTarget, attempt: (_, input) => ({ requestId: 'request', input }),
    memberClient: { getMembers: async () => ({ members: snapshot.members }) },
    participationClient: { getForm: async () => snapshot, getParticipation: async () => snapshot,
      submitParticipation: async (_, input) => { sent = input; return { eventId: 'event', ...input }; } } };
  const functions = source.slice(source.indexOf('async function reloadRegistration()'), source.indexOf('function closeDialog()'));
  const api = new Function(...Object.keys(context), functions + '\nreturn {reloadRegistration, submitRegistration};')(...Object.values(context));
  return { ...context, ...api, sent: () => sent };
}
test('lineup proxy registration loads current form without event revision and submits a person expectation', async () => {
  const snapshot = { eventId: 'event', members: [], responses: [], registrations: [], registrationLeaves: [] };
  const api = form(snapshot);
  await api.reloadRegistration();
  assert.equal(api.dialogError.value, '');
  assert.equal(api.registrationSnapshot.value.eventId, 'event');
  await api.submitRegistration();
  assert.deepEqual(api.sent().expectedParticipant, { person: null });
  assert.equal('revision' in api.sent(), false);
  snapshot.registrations.push({ id: 'guest', name: '外援', revision: 2, active: true });
  await api.reloadRegistration();
  await api.submitRegistration();
  assert.deepEqual(api.sent().expectedParticipant.person, { kind: 'registration', id: 'guest', name: '外援', revision: 2, active: true });
});
test('malformed participation form cannot enable submission', async () => {
  const api = form({ eventId: 'event', responses: [] });
  await api.reloadRegistration();
  assert.match(api.dialogError.value, /資料格式不正確/);
  await api.submitRegistration();
  assert.equal(api.sent(), undefined);
});
