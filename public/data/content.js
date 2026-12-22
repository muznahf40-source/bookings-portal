/* ==========================================================================
   Muses by Muz: everything you can edit lives in this one file.
   Prices, services, minutes, retainers, travel zones, the class date, products,
   FAQ, policies and links. Change a value, save, refresh the page.

   Anything marked `concept: true` (or listed as a placeholder) is an example
   made for this concept and is outlined when "Concept notes" is switched on
   in the footer. Replace those with your real details before going live.

   Prices, retainers, zones, wedding rates, policies and FAQ answers come from
   Muznah's homework answers (packet/scan/answers.md, scanned 2026-11-30).
   ========================================================================== */
window.MUSES = {

  brand: {
    name: 'Muses by Muz',
    artist: 'Muznah Nagaria',
    firstName: 'Muznah',
    handle: '@makeupbymuznah',
    city: 'Houston',
    // Her pick (Part 3, Q2). The old line, which she also ticked on row 212, is kept here for a one-line swap:
    // headline: ['I do makeup', 'that still looks', 'like you.'],
    headline: ['Makeup that photographs', 'beautifully and still', 'feels like you.'],
    locationLine: 'Houston, on-site across Greater Houston',
    doors: {
      book:  { label: 'Book me',       sub: 'Glam, hair or a bridal trial.' },
      learn: { label: 'Learn from me', sub: 'One-on-one lessons and a guide for your own face.' }
    },
    // Her own words, verbatim from the live site.
    bio: 'Hey, I’m Muznah! Soft glam is my thing — I’m all about that natural, lit-from-within look that photographs beautifully and still feels like you. I’ve done everything from bridal parties to quinceañeras to everyday glam, and no matter the occasion, my goal is the same: make you feel confident and put-together without looking “made up.” If you love a soft, glowy face and effortless finish, we’re going to get along great.',
    studioNote: 'My studio is in the Medical Center, Houston.',
    retainerNote: 'A 50% retainer is required to confirm every booking. It comes off your total.',
    payment: 'I take Zelle, after we have talked.',
    guideUrl: '/guides/soft-glam-guide.pdf',     // the free guide: put the PDF in public/guides/ and set this to '/guides/soft-glam-guide.pdf'; the sign-up then shows a download button straight away
    // Her words (A9, A5, A12), spelling cleaned only.
    value: 'I don’t believe in copying other artists’ work.',
    knownFor: 'Makeup that makes you look like your most authentic self. Very skin-like makeup!',
    feel: ['satisfied', 'gorgeous', 'excited'],
    photoCredit: null        // she asked for no photographer credit (Part 3, Q11)
  },

  links: {
    instagram: 'https://instagram.com/makeupbymuznah',
    tiktok: 'https://tiktok.com/@makeupbymuznah',
    portal: '/app.html?portal=1',
    resume: null            // set to a PDF address to show a "My résumé" link in About
  },

  /* ---- Services --------------------------------------------------------
     track 'slot'    = opens the slot picker (a real time is chosen)
     track 'inquiry' = goes to the weddings and groups inquiry
     studio / onsite = price in dollars; null means not offered there
     retainer        = a dollar amount, '50%' of the total, or null for none
     onsite is the price before travel and is the same base as the studio: every
     on-site booking adds its zone's travel fee, zone 1 included (zones below).
     Prices are Muznah's (homework, rows 1-19, 59-61; round 2, 2026-12-09). */
  services: [
    { id: 'soft-glam', name: 'Soft glam', group: 'makeup', minutes: 75, studio: 200, onsite: 200, retainer: '50%', track: 'slot', photo: 'look-06.jpg',
      blurb: 'My signature. Skin that looks like skin, a soft eye, and a finish that lasts through photos.' },
    { id: 'event-glam', name: 'Event glam', group: 'makeup', minutes: 90, studio: 250, onsite: 250, retainer: '50%', track: 'slot', photo: 'look-11.jpg',
      blurb: 'A little more of everything for galas, engagement shoots and big nights.' },
    { id: 'prom', name: 'Prom and formal', group: 'makeup', minutes: 75, studio: 250, onsite: 250, retainer: '50%', track: 'slot', photo: 'look-08.jpg',
      blurb: 'Fresh, camera-ready glam for prom, homecoming, quinces and graduation.' },

    { id: 'hollywood-curls', name: 'Hollywood curls', group: 'hair', minutes: 60, studio: 95, onsite: 95, retainer: '50%', track: 'slot', photo: 'look-03.jpg',
      blurb: 'Brushed-out waves with shine and hold.' },
    { id: 'bouncy-blowout', name: 'Bouncy blowout', group: 'hair', minutes: 45, studio: 75, onsite: 75, retainer: '50%', track: 'slot', photo: 'look-05.jpg',
      blurb: 'Volume at the root, soft movement at the ends.' },
    { id: 'slick-back-bun', name: 'Slick back bun', group: 'hair', minutes: 40, studio: 100, onsite: 100, retainer: '50%', track: 'slot', photo: 'look-13.jpg',
      blurb: 'Clean, polished and out of your face all night.' },

    { id: 'bridal-trial', name: 'Bridal trial', group: 'bridal', viaBridal: true, minutes: 120, studio: 300, onsite: 300, retainer: '50%', track: 'slot', photo: 'look-10.jpg',
      blurb: 'We build your wedding-day look together before the day, at my studio or your place. Not required, but I recommend it.' },
    { id: 'bridal-call', name: '15-minute bridal call', group: 'bridal', viaBridal: true, minutes: 15, studio: 0, onsite: null, retainer: null, track: 'slot', photo: 'look-14.jpg', remote: true,
      blurb: 'A free phone or video call about your date, your events and your party.' },
    { id: 'bridal-day', name: 'Bridal day-of', group: 'bridal', from: 350, track: 'inquiry', photo: 'look-01.jpg',
      blurb: 'Your makeup on the day, and your party if you like. Start with the estimate.' },

    { id: 'lesson', name: 'One-on-one makeup lesson', group: 'learn', minutes: 120, studio: 250, onsite: 250, retainer: '50%', track: 'slot', photo: 'class-brushes.jpg',
      blurb: 'Your face, your products, my method. You leave with a routine you can repeat.' },
    { id: 'group-class', name: 'Group makeup class', group: 'learn', minutes: 150, studio: 400, onsite: null, retainer: '50%', track: 'slot', photo: 'class-teaching.jpg', noQuote: true,
      travelNote: 'The class is at my studio. If you would rather I travel, message me for a quote: travel is extra, for my time and convenience.',
      specialUntil: '2027-01-30', specialLabel: 'January 30',   // the special rate ends after this date; then the regular price applies on its own
      groupSizes: [ { people: 2, price: 400, regular: 500 }, { people: 3, price: 500, regular: 750 }, { people: 4, price: 700, regular: 1000 } ],
      blurb: 'Learn together: two to four people, one class built around your faces. At my studio, or I can travel for an extra fee.' },
    { id: 'hair-lesson', name: 'One-on-one hair lesson', group: 'learn', track: 'inquiry', quoteOnly: true, photo: 'look-03.jpg',
      blurb: 'Learn to do your own hair, one on one. Ask me for a quote.' },
    { id: 'pro-training', name: 'Pro artist training', group: 'learn', minutes: 180, studio: 450, onsite: null, retainer: '50%', track: 'slot', photo: 'class-teaching.jpg',
      blurb: 'One on one for working and aspiring artists: technique and client flow. Bring your own kit.' },
    { id: 'editorial', name: 'Editorial and brand', group: 'learn', from: 300, track: 'inquiry', photo: 'look-12.jpg',
      blurb: 'Shoots, campaigns and content days.' }
  ],

  /* Where the face is in each photo: [x %, y %, zoom]. The Book section's large photo uses this
     to show a close-up, so it does not repeat the full frames in the Looks wall. */
  photoFocus: {
    'look-06.jpg': [48, 30, 1.5], 'look-11.jpg': [48, 36, 1.7], 'look-08.jpg': [50, 40, 1.7],
    'look-03.jpg': [46, 34, 1.25], 'look-05.jpg': [50, 36, 1.35], 'look-13.jpg': [52, 32, 1.35],
    'look-10.jpg': [40, 26, 1.6], 'look-14.jpg': [46, 36, 2.2], 'look-01.jpg': [50, 20, 1.7],
    'about.jpg': [50, 22, 1.5], 'class-brushes.jpg': [48, 36, 1.6], 'class-teaching.jpg': [50, 42, 1.6], 'look-09.jpg': [56, 40, 1.4], 'look-12.jpg': [42, 72, 1.7]
  },

  serviceGroups: [
    { id: 'makeup', name: 'Makeup' },
    { id: 'hair',   name: 'Hair' },
    { id: 'bridal', name: 'Bridal' },
    { id: 'learn',  name: 'Lessons and brand work' }
  ],

  addons: [
    { id: 'body-glow', name: 'Body glow', detail: 'Collarbones and shoulders', price: 25, appliesTo: ['makeup', 'bridal'] },
    { id: 'early', name: 'Early morning', detail: 'Any start before 7am', price: 25, auto: true },
    // Hair can be added to any makeup slot. These read their price and minutes from the hair services above.
    // Makeup and hair booked together take comboOff off the two (round 2).
    { id: 'add-hair', name: 'Add hair', detail: 'Tell me when you book, so I can pack for it', styles: ['hollywood-curls', 'bouncy-blowout', 'slick-back-bun'], appliesTo: ['makeup', 'bridal'] }
  ],

  comboOff: 0.05,   // 5% off makeup and hair booked together

  // Every on-site booking adds its zone's travel fee, zone 1 included; it goes up with distance (rows 34-36).
  zones: [
    { id: 1, name: 'Zone 1', fee: 20, areas: ['Inner Loop', 'Medical Center', 'Galleria', 'Heights'] },
    { id: 2, name: 'Zone 2', fee: 50, areas: ['Sugar Land', 'Pearland', 'Bellaire', 'Katy', 'Spring Branch'] },
    { id: 3, name: 'Zone 3', fee: 80, areas: ['The Woodlands', 'Cypress', 'League City', 'Richmond', 'Galveston'] }
  ],

  /* Wedding and group rates (rows 13-33, round 2 2026-12-09). Flat rate per person. The bride's makeup is $350 and
     her hair from $175 (hair depends on the style); makeup and hair together take 5% off (comboOff above).
     Another person: $325 for hair and makeup, $250 makeup, hair from $75.
     One simple rule: bride $350 makeup, $175 hair (5% off the two together); guests $325 hair and makeup, $250 makeup, hair from $75;
     guests take 10% off together from 2 up (so two people's makeup is $450). 5% off for 2 events. South Asian multi-day: $300 an event
     when booked for three events. */
  wedding: {
    bride:  { makeup: 350, hair: 175 },
    person: { both: 325, makeup: 250, hair: 75 },
    personFrom: { hair: true },     // hair depends on the style: the estimate shows "from"
    groupOff: 0.10,                     // guests (everyone but the bride) take 10% off together, from 2 guests up
    groupMin: 2,
    maxPeople: 4,                       // the most she can do in one go, the bride included
    packages: { multi: { perEvent: 300, events: 3 } },
    twoEventsOff: 0.05,                      // 5% off when booking 2 events
    earlyBefore: '07:00',      // a start before this adds the early fee
    earlyFee: 25,
    dateHold: 200,
    dateHoldDays: 7,
    steps: [
      { title: 'Get your estimate', text: 'Four questions below give you a running total. No email needed.' },
      { title: 'Check your date', text: 'See if I am open, then hold the date for 7 days while you decide.' },
      { title: 'Talk it through', text: 'A free 15-minute call about your events, your party and your timeline.' },
      { title: 'Your trial', text: 'We build the look together on any day that suits you, at my studio or your place, booked ahead. Not required, but I recommend it.' },
      { title: 'The day', text: 'I come to you with a full kit and a getting-ready schedule for everyone in a chair.' }
    ]
  },

  /* ---- Slot rules. Every day Tuesday to Saturday shows open, 10 to 6. A booking here is a
     request: you call them and confirm it, so nothing is pre-booked. To close a day (a holiday,
     a day you are already booked), add it to closedDates as 'YYYY-MM-DD'. */
  slotRules: {
    daysAhead: 400,                      // "a year plus in advance" (row 41)
    openDays: [2, 3, 4, 5, 6],          // 0 = Sunday. Tuesday to Saturday.
    open: '10:00',
    close: '18:00',
    stepMinutes: 30,
    gapAfter: 120,                       // after a booked slot, the next two hours stay free (row 42)
    earlyStarts: ['05:00', '05:30', '06:00', '06:30'],   // on-site only, adds the early morning fee
    takenPercent: 0,                     // nothing is shown as pre-booked
    closedDates: [],                     // e.g. ['2026-12-25', '2027-01-02']
    seed: 'muses'
  },

  // Her masterclass is a past event; she is not planning another one right now (rows 62-65, 74).
  classLast: { name: 'My masterclass', when: 'October 17, 2026', where: 'Glow Loft, Houston', seats: 20, line: 'October 17, 2026, Glow Loft, Houston, 20 seats' },

  /* Real photos and a short silent clip from the October 2026 class. The only facts stated on the
     page are in `facts`. Do not add details here that are not true of the class. */
  classMedia: {
    facts: 'Houston, October 2026, 20 seats',
    video: 'assets/video/class-loop-wide.mp4',
    poster: 'assets/video/class-loop-wide-poster.jpg',
    videoAlt: 'Muznah applying makeup to a seated model at the masterclass',
    stills: [
      { file: 'class-teaching.jpg', alt: 'Muznah applying blush to the model in front of a white backdrop' },
      { file: 'class-table.jpg', alt: 'An attendee\u2019s table from above, with the printed class cards' }
    ]
  },

  products: [
    { slug: 'soft-glam-101', name: 'Soft Glam 101', price: 25, audience: 'For your own face',
      blurb: 'My soft glam routine in order, what each step does, and a one-page cheat sheet.' }
  ],

  /* The learning ladder, lowest step first.
     kind: signup | product | class | service. ref points at a product slug or service id. */
  ladder: [
    { kind: 'signup',  name: 'Free basics guide', price: 0, note: 'Join my list and I send it over.' },
    { kind: 'product', ref: 'soft-glam-101' },
    { kind: 'service', ref: 'lesson', name: 'One-on-one lesson', note: 'Two hours on your own face.' },
    { kind: 'service', ref: 'pro-training', name: 'Pro artist training', note: 'Three hours, one on one.' }
  ],

  lookTags: [
    { id: 'bridal',    name: 'Bridal' },
    { id: 'signature', name: 'Signature bride' },
    { id: 'soft-glam', name: 'Soft glam' },
    { id: 'bts',       name: 'Behind the scenes' }
  ],
  /* book = the service "Book this look" opens. Titles are descriptive only, no client names. */
  looks: [
    { id: '01', file: 'look-01.jpg', w: 2, h: 3, tags: ['bridal'],    title: 'Mehndi in pink', note: 'Fresh skin and a soft rose lip so the dupatta does the talking.', book: 'bridal-trial' },
    { id: '06', file: 'look-06.jpg', w: 9, h: 16, tags: ['soft-glam'], title: 'Soft glam, up close', note: 'Glowy base, lifted eye, a your-lips-but-better lip.', book: 'soft-glam' },
    { id: '02', file: 'look-02.jpg', w: 4, h: 5, poster: true, tags: ['signature'], title: 'The Signature Bride, seated', note: 'From my Signature Bride campaign. Warm bronze eye, glowing skin, full jewelry.', book: 'bridal-trial' },
    { id: '13', file: 'look-13.jpg', w: 2, h: 3, tags: ['soft-glam'], title: 'Glow with a slick back', note: 'Sculpted, dewy skin with a clean slick back bun.', book: 'soft-glam', hair: 'slick-back-bun' },
    { id: '10', file: 'look-10.jpg', w: 2, h: 3, tags: ['bridal'],    title: 'Nikkah morning', note: 'Luminous base and a classic liner under an ivory dupatta.', book: 'bridal-trial' },
    { id: '03', file: 'look-03.jpg', w: 9, h: 16, tags: ['soft-glam'], title: 'Soft glam and curls', note: 'Golden-hour skin with brushed-out Hollywood curls.', book: 'soft-glam', hair: 'hollywood-curls' },
    { id: '09', file: 'look-09.jpg', w: 2, h: 3, tags: ['bts'],       title: 'At the mirror', note: 'Wedding morning, mid-touch-up. This is what on-site looks like.', book: 'bridal-call' },
    { id: '11', file: 'look-11.jpg', w: 2, h: 3, tags: ['soft-glam'], title: 'Evening soft glam', note: 'Bronzed lids and a brown-rose lip for a night out.', book: 'event-glam' },
    { id: '14', file: 'look-14.jpg', w: 2, h: 3, tags: ['bridal'],    title: 'Bridal red', note: 'A traditional red look with a strong brow and a soft-matte base that holds outdoors.', book: 'bridal-trial' },
    { id: '05', file: 'look-05.jpg', w: 3, h: 4, tags: ['soft-glam'], title: 'Soft glam and a blowout', note: 'Satin skin, a mauve lip and a bouncy blowout.', book: 'soft-glam', hair: 'bouncy-blowout' },
    { id: '12', file: 'look-12.jpg', w: 4, h: 5, poster: true, tags: ['signature'], title: 'The Signature Bride, in motion', note: 'From my Signature Bride campaign. Two frames, one look.', book: 'bridal-trial' },
    { id: '15', file: 'look-15.jpg', w: 3, h: 2, tags: ['signature'], title: 'The Signature Bride, in profile', note: 'From my Signature Bride campaign. Soft bronze eye, glowing skin, full jewelry.', book: 'bridal-trial' },
    { id: '16', file: 'look-16.jpg', w: 3, h: 2, tags: ['bts'], title: 'Final touches', note: 'Blush on the Signature Bride, the last step before the shoot.', book: 'bridal-call' },
    { id: '04', file: 'look-04.jpg', w: 3, h: 4, tags: ['soft-glam'], title: 'Everyday soft glam', note: 'Light coverage, defined brows and a peachy lip.', book: 'soft-glam' },
    { id: '08', file: 'look-08.jpg', w: 2, h: 3, tags: ['soft-glam'], title: 'Formal night', note: 'Flushed cheeks and wispy lashes for a formal.', book: 'prom' },
    { id: '07', file: 'look-07.jpg', w: 3, h: 4, tags: ['soft-glam'], title: 'Barely-there glow', note: 'Sheer base, cream blush and soft waves.', book: 'soft-glam', hair: 'bouncy-blowout' }
  ],

  // All four are real numbers from Muznah (rows 232-237).
  proof: [
    { value: '5.9M', label: 'video views' },
    { value: '200', label: 'clients' },
    { value: '2023', label: 'the year I started' },   // "Since 2023"
    { value: '20', label: 'seat masterclass, October 2026' }
  ],

  // Only real reviews the client agreed to share (row 228). Add more as { text: 'what they said', who: 'First name', what: 'quince' }. The "Kind words" section on the home page appears once there are three or more.
  reviews: [
    { text: 'My makeup looked flawless. I got so many compliments, and it lasted throughout my shoot.', who: 'Rav', what: 'Photoshoot' }
  ],

  // Her rules (rows 44-52), in her words where she wrote them.
  policies: [
    { title: 'Retainers', text: 'A 50% retainer is required to confirm every booking. It holds your slot, comes off your total and is non-refundable. If you change your booking, I may ask for a new retainer.' },
    { title: 'Rescheduling', text: 'Moving your slot counts as a cancellation. A new date is a new booking.' },
    { title: 'Running late', text: 'I can hold your slot for 15 minutes. After that I may need to shorten the service so the next client starts on time.' },
    { title: 'On-site travel', text: 'Every on-site booking adds a travel fee by zone, and it goes up with distance: $20, $50 or $80. Paid parking and tolls are added at cost.' },
    { title: 'Early mornings', text: 'Any start before 7am adds $25.' },
    { title: 'Makeup and hair', text: 'Book makeup and hair together and you get 5% off the two.' },
    { title: 'Groups', text: 'A flat rate per person, and 5% off when you book me for 2 events. Group makeup classes are for 2 to 4 people, at my studio. If you want me to travel, ask for a quote: travel is extra.' },
    { title: 'Paying', text: 'I take Zelle. Nothing is paid on this site: you send me your request, we talk, then I take the retainer.' }
  ],

  faq: [
    { q: 'How do I book you?', a: 'Pick a service, a day and a time, and add your details. That sends me a message, and I take payment after we have talked. Weddings and groups can start with the estimator so you see a total first.' },
    { q: 'Do you come to me?', a: 'Yes. I travel across Greater Houston in three zones. You can also come to my studio, which costs a little less.' },
    { q: 'How do I pay?', a: 'Zelle. A 50% retainer is required to confirm your booking. Once we have talked, I tell you how to send it. My studio is in the Medical Center.' },
    { q: 'How should I arrive?', a: 'Clean, moisturized skin with no makeup. For hair, come with clean, fully dry hair unless I tell you otherwise.' },
    { q: 'Are lashes included?', a: 'Strip or cluster lashes are included with event glam and bridal. Add them to soft glam any time, just tell me in the notes.' },
    { q: 'Do you do South Asian bridal?', a: 'Yes, and I love it. Mehndi, nikkah, shaadi and walima looks can each get their own plan. The bridal call is the best place to start.' },
    { q: 'I am an artist. Can I learn from you?', a: 'Yes. Book a one-on-one makeup lesson, or pro artist training one on one. Bring your own kit.' },
    { q: 'Do you teach hair?', a: 'Yes, one on one. Ask me for a quote.' }
  ]
};
