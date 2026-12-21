/* ==========================================================================
   Muses by Muz: the Learn page and the three product sales pages.
   Plain script so it loads from a folder (file://). Edit the words here.

   MUSES_LEARN     the education ladder on learn.html
   MUSES_PRODUCTS  one entry per product sales page (product-<slug>.html). One guide now: Soft Glam 101.

   Prices are NOT set here. They come from data/content.js (products, services,
   classLast), so a price changed there changes everywhere.
   ========================================================================== */

window.MUSES_LEARN = {
  /* The steps on learn.html, in the order she would teach someone (not by price).
     'signup' = the free guide; anything else is a product slug or a service id from content.js.
     `branch` is the side path for artists. (Her order, rows 65-66: one-on-one, no class.) */
  path: ['signup', 'soft-glam-101', 'lesson'],
  branch: ['pro-training'],

  // One plain sentence per rung: what it is.
  rungs: {
    signup: 'The handful of steps I teach everyone first, sent to your inbox with the right next step for you.',
    'soft-glam-101': 'My soft glam routine in 12 steps, with a save and a splurge for each one. Start here if you are doing your own face.',
    lesson: 'Two hours on your own face with your own products. You leave with a routine you can repeat.',
    'pro-training': 'Three hours, one on one, for working and aspiring artists: technique and client flow. No kit is included; bring your own.'
  },
  // What a one-on-one session covers. A draft for Muznah to correct.
  oneOnOne: {
    lesson: ['We go through your makeup bag and keep what works', 'I do one side of your face, you do the other', 'You leave with your routine written down'],
    'pro-training': ['Technique on a model or on you, your choice', 'Your kit: what to add, what to stop carrying', 'Client flow, timing and how to price a booking']
  }
};

/* `length` is copied from products/<slug>/blurb.json and is the only place a page count is written.
   js/pages.js reads the number out of it; `format` and any other text use {pages} where the count belongs. */
window.MUSES_PRODUCTS = {

  'soft-glam-101': {
    slug: 'soft-glam-101',
    name: 'Soft Glam 101',
    sub: 'A guide by Muznah',
    tagline: 'My soft glam routine, one step at a time, so it looks at home the way it does in my chair.',
    length: '33-page printable PDF guide (US letter), with a short video for each of the 12 steps (videos to be filmed)',
    format: '{pages}-page printable PDF, US letter',
    audience: 'Anyone doing their own makeup: event guests, bridesmaids, prom families, and anyone who wants their soft glam to look at home the way it does in the chair.',
    benefits: [
      { title: 'Get the order right', text: 'Twelve steps in the order I do them, with what each one is for. When soft glam goes wrong at home it is usually the order and the amount, not the products.' },
      { title: 'Shop once, on any budget', text: 'Every step has a save and a splurge example, and the skin and shade checks come before you buy anything.' },
      { title: 'Make it yours', text: 'Adjustments for your skin type, your depth and your eye shape, plus 10, 25 and 45-minute versions of the routine.' }
    ],
    whatsInside: [
      'My soft glam routine in 12 steps, in order, with what each step does and why',
      'A save and a splurge product example for every step, so you can shop on any budget',
      'Skin type, undertone and shade-matching checks to do before you buy anything',
      'Adjustments for oily, dry, mature and textured skin, for deeper and olive skin, and for hooded, monolid and deep-set eyes',
      'Twelve common mistakes and the fix for each',
      'How to make it photograph well and last: flash, phones, touch-ups and a bag kit',
      '10, 25 and 45-minute versions of the routine',
      'A one-page cheat sheet, a shade list and a practice log to print'
    ],
    // Things the product promises that do not exist yet. Shown honestly and marked as placeholders.
    pending: [
      { title: 'Step videos', text: 'A short video for each of the 12 steps is planned and has a marked slot in the guide. They are not filmed yet. The guide is complete without them.', concept: 'The 12 step videos do not exist yet. Film them, or remove this line' }
    ],
    previews: [
      { page: 10, caption: 'Step three: a thin base, in two passes' },
      { page: 15, caption: 'Step eight: the soft wash eye' },
      { page: 31, caption: 'The cheat sheet to keep by your mirror' }
    ],
    forYou: ['You do your own makeup for weddings, events and photos', 'You own products you are not sure how to use', 'You want a soft, glowy face that still looks like you'],
    notForYou: ['You want a heavy, full-coverage glam tutorial', 'You are a working artist. Pro artist training, one on one, is the place for that'],
    faq: [
      { q: 'What exactly do I get?', a: 'A {pages}-page PDF guide sized for US letter paper. Read it on your phone or print it. The cheat sheet, shade list and practice log are made to be printed.' },
      { q: 'Do I have to buy the products you name?', a: 'No. The brands in the guide are well-known examples of each product type at two price points, so you know what to look for. There are no affiliate links in the guide.' },
      { q: 'Are the videos included?', a: 'Not yet. Each step has a slot for a short video that I still need to film. The written guide does not depend on them.' },
      { q: 'I have never done a full face before. Is this too advanced?', a: 'No. It starts with tools and skin checks, and every step says how much product to use and where it goes.' }
    ]
  }
};
