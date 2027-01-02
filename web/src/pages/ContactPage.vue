<script lang="ts">
// Outside the page's own setup, so that a half-written message is still there after a look at another page.
import { reactive } from 'vue';
const empty = { name: '', email: '', message: '', subject: '' };
const draft = reactive({ ...empty });
</script>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue';
import { post } from '../lib/api.ts';
import { words } from '../state/atlas.ts';

const state = ref<'' | 'sending' | 'sent' | 'wrong' | 'failed'>('');
const answerTo = ref('');
const thanks = useTemplateRef('thanks'),
  first = useTemplateRef('first');
async function send() {
  if (state.value === 'sending') return;
  state.value = 'sending';
  const sending = { ...draft };
  state.value = await post('/contact', sending);
  if (state.value !== 'sent') return;
  answerTo.value = sending.email;
  Object.assign(draft, empty);
  await nextTick();
  thanks.value?.focus(); // the button that had the focus is gone
}
async function again() {
  state.value = '';
  await nextTick();
  first.value?.focus();
}
</script>

<template>
  <header class="opening">
    <h2>{{ words.contactPage.title }}</h2>
    <p>{{ words.contactPage.intro }}</p>
  </header>
  <div class="leaf">
    <section v-if="state === 'sent'">
      <h2 ref="thanks" tabindex="-1">{{ words.contactPage.sent }}</h2>
      <p class="answer">{{ words.contactPage.thanks(answerTo) }}</p>
      <button class="go alt" @click="again">{{ words.contactPage.another }}</button>
    </section>
    <section v-else>
      <form class="letter" @submit.prevent="send">
        <label
          >{{ words.contactPage.name
          }}<input ref="first" v-model="draft.name" name="name" autocomplete="name" maxlength="100" required
        /></label>
        <label
          >{{ words.contactPage.email
          }}<input
            v-model="draft.email"
            type="email"
            name="email"
            autocomplete="email"
            maxlength="200"
            required
            aria-describedby="email-why"
        /></label>
        <p id="email-why" class="small">{{ words.contactPage.emailWhy }}</p>
        <label
          >{{ words.contactPage.message
          }}<textarea v-model="draft.message" name="message" rows="7" maxlength="5000" required></textarea>
        </label>
        <!-- Only robots find this box. See /contact in src/api.ts. -->
        <div class="unseen" aria-hidden="true">
          <input v-model="draft.subject" name="subject" tabindex="-1" autocomplete="off" />
        </div>
        <p v-if="state === 'wrong' || state === 'failed'" class="unsent" role="alert">{{ words.contactPage[state] }}</p>
        <button class="go" :aria-disabled="state === 'sending'">
          {{ state === 'sending' ? words.contactPage.sending : words.contactPage.send }}
        </button>
        <p class="small">{{ words.contactPage.kept }}</p>
      </form>
    </section>
    <section>
      <h2>{{ words.contactPage.credit }}</h2>
      <p>{{ words.contactPage.creditHow }}</p>
    </section>
  </div>
</template>

<style>
.letter label {
  display: block;
  margin-top: 16px;
  font-weight: 700;
}

.letter label:first-child {
  margin-top: 0;
}

.letter :is(label input, textarea) {
  display: block;
  width: 100%;
  min-height: 48px;
  margin-top: 4px;
  padding: 10px 12px;
  border: 2px solid var(--ink);
  border-radius: 5px;
  background: var(--card);
  font-size: 17px;
  font-weight: 400;
}

.letter textarea {
  resize: vertical;
}

.letter .small {
  margin: 4px 0 0;
}

.letter .go {
  margin: 16px 0;
  min-width: 120px;
}

.letter .unsent {
  margin: 16px 0 0;
  color: var(--hott);
  font-weight: 700;
}

@media (max-width: 859.9px) {
  .leaf:has(.letter, .answer) section + section {
    margin-top: 32px;
  }
}

.answer {
  overflow-wrap: anywhere;
}
</style>
