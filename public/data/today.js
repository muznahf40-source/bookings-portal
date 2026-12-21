/* ==========================================================================
   Muses by Muz: today.html, the page a QR card opens at a wedding or class.
   Edit this file before each event. Plain script, loads from file://.

   used     what went on the face today, in order: the step and the product, as you would
            write them. Add, change or remove lines freely. The list below is an
            example until you set your own (her note: "I will add my own").
   ========================================================================== */
window.MUSES_TODAY = {
  // Shown under the greeting. Leave null to show a marked blank.
  event: null,                       // for example 'Ayesha and Omar, the mehndi'
  greeting: 'Lovely to meet you today.',
  lede: 'Here is what went on your face, how to keep it fresh tonight, and how to book me for your own day.',

  used: [
    { step: 'Skin prep', product: 'Tatcha The Dewy Skin Cream' },
    { step: 'Primer', product: 'e.l.f. Power Grip Primer' },
    { step: 'Foundation', product: 'Armani Beauty Luminous Silk Foundation' },
    { step: 'Concealer', product: 'Tarte Shape Tape Concealer' },
    { step: 'Blush', product: 'e.l.f. Camo Liquid Blush' },
    { step: 'Setting powder', product: 'Laura Mercier Translucent Loose Setting Powder' },
    { step: 'Lips', product: 'Maybelline Lifter Gloss' },
    { step: 'Setting spray', product: 'Urban Decay All Nighter Setting Spray' }
  ],

  // A draft from standard practice. Correct it to your own advice.
  touchups: [
    { title: 'Blot before anything else', text: 'Press a tissue or blotting paper onto any shine. Press and lift. Wiping moves the makeup underneath.' },
    { title: 'Powder only where you shine', text: 'A little powder on the center of your face, pressed in with a puff. Leave your cheeks alone so the glow stays.' },
    { title: 'Smooth, then leave it', text: 'If anything has creased under your eyes, tap it flat with a clean fingertip. Do not add more concealer on top.' },
    { title: 'Lips after you eat', text: 'Line the edges again, fill in, and blot once. That is the one thing worth carrying in your bag.' },
    { title: 'Happy tears', text: 'Hold a folded tissue under your lower lashes and let it catch them. Dab, never rub.' },
    { title: 'Before bed', text: 'Take it all off. An oil or balm cleanser first, then your usual face wash.' }
  ],

  // The services offered at the bottom of the page, by id from data/content.js.
  book: ['soft-glam', 'event-glam', 'bridal-call', 'lesson']
};
