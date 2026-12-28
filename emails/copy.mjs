/**
 * The words of Fjorr's emails. Edit here, then run `node emails/build.mjs`.
 * {{like_this}} is filled in by Postmark when the email is sent.
 */

export const SITE = 'https://www.fjorr.com';

/** Printed at the bottom of every newsletter. The law asks for a real one. */
export const POSTAL_ADDRESS = '35 Miller Ave Unit #748, Mill Valley, CA 94941';

const film = (slug, name, teaser, runtime) => ({
  name,
  teaser,
  runtime,
  image: `https://media.fjorr.com/films/${slug}/fjorr-${slug}-blok-ogrf.jpg`,
  url: `${SITE}/film/${slug}`,
});

const MOONSHOT = film('moonshot', 'Moonshot', 'No map. No proof. Full send.', '2:03');
const SHOEBOX = film('shoebox', 'Shoebox', 'The making of a mythical artifact.', '2:07');
const JOBS = film('steve-jobs-pep-talk', 'Steve Jobs Pep Talk', 'Love what you do.', '1:51');
const CHAMPION = film('unexpected-champion', 'Unexpected Champion', 'They weren’t expected to finish.', '1:30');

/**
 * kind "member" = something about one person's membership.
 * kind "news"   = the newsletter: gets the postal address and an unsubscribe link.
 */
export const EMAILS = [
  {
    id: 'free-welcome',
    name: 'Free welcome',
    when: 'Right after someone joins free',
    kind: 'member',
    subject: 'Welcome to the myth engine',
    preview: 'The world’s greatest stories, as short films.',
    footer: ['You’re getting this because you joined Fjorr at ', '.'],
    sample: { member_number: '10482', founding: 'yes' },
    body: [
      { mark: 'Fjorr Member No.', value: '{{member_number}}', founding: true },
      { p: 'Thanks for joining. Fjorr turns the stories that shaped what it means to be human into short films. Free for anyone in the world. Ad-free. Under twenty minutes, always.' },
    ],
  },
  {
    id: 'paid-welcome',
    name: 'Paid welcome',
    when: 'Right after someone’s first payment',
    kind: 'member',
    subject: 'Thank you',
    preview: 'You’re helping make the next film.',
    footer: ['You’re getting this because you became a paid member at ', '.'],
    sample: { member_number: '10482', founding: 'yes', price: '$4', renews_on: 'January 31, 2027' },
    body: [
      { mark: 'Fjorr Member No.', value: '{{member_number}}', founding: true, supporter: true },
      { p: 'Thank you. You’re now helping turn the world’s greatest stories into short films. Because of you, they stay ad-free, and free for anyone in the world. You’ll see new films before they’re public. You can also nominate the stories we should tell next.' },
      { button: 'Open your account', url: `${SITE}/account` },
      // The renewal line is left out for people who were given their membership.
      { small: '{{#renews_on}}{{../price}} a month. Renews automatically on {{.}}. Cancel anytime from your account. {{/renews_on}}Questions? Just reply.' },
    ],
  },
  {
    id: 'newsletter-welcome',
    name: 'Newsletter welcome',
    when: 'Right after someone subscribes',
    kind: 'news',
    subject: 'We don’t feed algorithms',
    preview: 'So this is how you’ll hear from us.',
    sample: {},
    body: [
      { h1: 'We’re not on social media.' },
      { p: 'Thanks for subscribing. We’ll email you when there’s a new short film, and now and then about how one got made. That’s it, and we’ll never sell your information.' },
    ],
  },
  {
    id: 'membership-canceled',
    name: 'Membership canceled',
    when: 'Right after a member cancels',
    kind: 'member',
    subject: 'Membership canceled',
    preview: 'Thank you for helping make these films.',
    sample: { ends_on: 'January 31, 2027', member_number: '10482' },
    body: [
      { h1: 'Thank you for your support.' },
      { p: 'You helped turn the world’s greatest stories into short films, and kept them free for anyone in the world. We’re grateful you were part of it. Your paid membership is canceled, and you won’t be charged again. You’ll still see new films early until {{ends_on}}. After that, you’re still a member, free, and No. {{member_number}} stays yours.' },
      { p: 'Would you tell us why you canceled? Just reply to this email. Even one sentence helps us make Fjorr better.' },
      { button: 'Keep my membership', url: `${SITE}/account/membership` },
      { small: 'You can change your mind any time before {{ends_on}}.' },
    ],
  },
  {
    id: 'launch',
    // Thor chose targeted outreach instead, December 28, 2026. Kept here, but not built.
    shelved: true,
    name: 'Launch announcement',
    when: 'January 1, once, to the whole newsletter list',
    kind: 'news',
    subject: 'Fjorr is open',
    preview: 'The world’s greatest stories, as short films. Free for anyone.',
    sample: {},
    body: [
      { h1: 'Fjorr is open.' },
      { p: 'Today we’re opening a home for the world’s greatest stories, told as short films. Free for anyone in the world. No ads. Under twenty minutes, always. They’re not made to keep you glued to glass. They’re made to send you back into the world with something to carry.' },
      { button: 'Come in', url: SITE },
      { h2: 'Start with these' },
      { film: MOONSHOT },
      { film: SHOEBOX },
      { film: CHAMPION },
      { film: JOBS },
      { h2: 'Two ways to help' },
      { p: 'Forward this to one person who’d love it. We’re not on social media, so that’s the whole marketing plan. Join free, or help pay for the next film for $4 a month.' },
      { link: 'Become a member', url: `${SITE}/membership` },
    ],
  },
  {
    id: 'new-film',
    name: 'New film',
    when: 'Each time a film comes out, to the newsletter list',
    kind: 'news',
    // Free members get it too.
    why: 'you subscribed or joined at fjorr.com.',
    subject: 'New film: {{film_name}}',
    preview: '{{film_teaser}}',
    sample: {
      film_name: SHOEBOX.name,
      film_teaser: SHOEBOX.teaser,
      film_runtime: SHOEBOX.runtime,
      film_image: SHOEBOX.image,
      film_url: SHOEBOX.url,
      // The film’s description in the Fjorr app, without the asterisks around titles.
      film_description: 'Anyone can look at a waffle iron and see waffles. Bill Bowerman saw a sneaker. The track coach was frustrated that his runners kept slipping, so he thought the iron’s pattern would give them grip. The shoe worked. Only twelve pairs were made. In 2019, one sold for $437,500, then a record for a sneaker. We made Shoebox because it’s about a rare human ability: looking at a thing and seeing what it could become.',
    },
    body: [
      { kicker: 'New film · {{film_runtime}}' },
      // The picture carries the title.
      { poster: '{{film_image}}', url: '{{film_url}}', alt: '{{film_name}}' },
      { p: '{{film_description}}' },
      { button: 'Watch the film', url: '{{film_url}}' },
      { small: 'Know someone who’d love it? Forward this.' },
    ],
  },
];
