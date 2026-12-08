<script setup lang="ts">
// The home page: the look chooser, the opening, the collection (a card per toy, then the next one to come with the way
// to hear about it), and why. One set of markup and words for every look; the looks (assets/css/looks/) lay it out,
// so nobody misses anything on another day. Prerendered, so every toy's words are in the HTML.
import { HOME_SECTION_IDS, OPERATOR_SITE } from '#shared/constants/site';
import { COPY } from '~/constants/copy';
import { TOYS } from '~/constants/toys';

usePageMeta({
  title: COPY.pages.homeTitle,
  description: COPY.pages.homeDescription,
});

// The next toy's place in the collection, after every one listed.
const nextNumber = String(TOYS.length + 1);
</script>

<template>
  <div>
    <LookChooser />

    <section
      class="intro"
      aria-labelledby="intro-title"
    >
      <div class="intro__words">
        <h1
          id="intro-title"
          class="intro__title"
        >
          {{ COPY.home.headingLead }} <mark>{{ COPY.home.headingEmphasis }}</mark>
        </h1>
        <p class="intro__lead">
          {{ COPY.home.intro }}
        </p>
      </div>
      <aside
        class="tip"
        :aria-label="COPY.home.tipLabel"
      >
        <p
          v-for="line in COPY.home.tip"
          :key="line"
        >
          {{ line }}
        </p>
      </aside>
    </section>

    <section
      :id="HOME_SECTION_IDS.collection"
      class="collection"
      aria-labelledby="collection-title"
    >
      <h2
        id="collection-title"
        class="visually-hidden"
      >
        {{ COPY.home.collectionHeading }}
      </h2>
      <div class="toys">
        <ToyItem
          v-for="toy in TOYS"
          :key="toy.id"
          :toy="toy"
        />

        <article
          class="toy toy--next"
          aria-labelledby="next-title"
        >
          <div
            class="toy__art toy__art--empty"
            aria-hidden="true"
          >
            {{ nextNumber }}
          </div>
          <div class="toy__words">
            <p class="toy__tag">
              <span class="toy__no">{{ COPY.toy.number(nextNumber) }}</span> {{ COPY.home.nextTag }}
            </p>
            <h3
              id="next-title"
              class="toy__title"
            >
              {{ COPY.home.nextHeading }}
            </h3>
            <p class="toy__what">
              {{ COPY.home.nextBody }}
            </p>
            <div class="toy__foot">
              <UpdatesPageLink
                class="button toy__play"
                to-form
              >
                {{ COPY.home.nextSignup }}
              </UpdatesPageLink>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section
      :id="HOME_SECTION_IDS.about"
      class="why"
      aria-labelledby="why-title"
    >
      <div class="why__head">
        <h2
          id="why-title"
          class="why__title"
        >
          {{ COPY.home.whyHeading }}
        </h2>
        <p class="why__body">
          {{ COPY.home.whyBody }}
        </p>
        <p class="why__maker">
          {{ COPY.home.makerBody }}
          <a :href="OPERATOR_SITE.url">{{ COPY.home.makerLink }} <span aria-hidden="true">↗</span></a>
        </p>
      </div>
      <ul class="why__facts">
        <li
          v-for="fact in COPY.home.facts"
          :key="fact.label"
          class="why__fact"
        >
          <b class="why__fact-label">{{ fact.label }}</b> <span>{{ fact.body }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
