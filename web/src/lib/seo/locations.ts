// City definitions and the address -> city resolver behind /thrift-store/[city].
//
// `profiles.address` is free-text typed by sellers during onboarding - real
// values in production look like "Butwal, Kalikanagar", "Butwal-11,Devinagar",
// "Tilottama-3,Drivertole", "Lakeside-6,Ammbot,Street No:5,Pokhara", "koteshwor".
// Rather than ask 100+ sellers to re-onboard behind a structured city field, we
// resolve those strings against a per-city alias list of wards, tole names, and
// neighbouring municipalities. Longest alias wins, so "tilottama" beats a bare
// district match.
//
// Note: "rupandehi" maps to Butwal deliberately - it is the district seat, and a
// seller who typed only the district is far more likely to be in the Butwal
// corridor than anywhere else in it.

export interface NepalCity {
  slug: string
  name: string
  district: string
  province: string
  geo: { lat: number; lng: number }
  /** Lowercase, punctuation-free fragments matched against profiles.address. */
  aliases: string[]
  /** Display names used in page copy so each city reads locally, not templated. */
  localities: string[]
  /** Typical NCM delivery window from a Kathmandu/seller hub. */
  deliveryEstimate: string
  /** Unique intro paragraphs. Never share copy between cities. */
  intro: string[]
  faqs: Array<{ question: string; answer: string }>
}

export const NEPAL_CITIES: NepalCity[] = [
  {
    slug: 'butwal',
    name: 'Butwal',
    district: 'Rupandehi',
    province: 'Lumbini',
    geo: { lat: 27.7006, lng: 83.4487 },
    aliases: [
      'butwal',
      'kalikanagar',
      'kalika nagar',
      'devinagar',
      'devi nagar',
      'traffic chowk',
      'milan chowk',
      'milanchowk',
      'golpark',
      'gol park',
      'amarpath',
      'sukkhanagar',
      'deepnagar',
      'belbas',
      'motipur',
      'manigram',
      'tilottama',
      // Sellers spell this both ways; both appear in production data.
      'tillotama',
      'drivertole',
      'driver tole',
      'divertiole',
      'sainamaina',
      'shankarnagar',
      'durganagar',
      'yogikuti',
      'dinganagar',
      // District seat: a seller who typed only the district is far more likely
      // to be in the Butwal corridor than anywhere else in Rupandehi.
      'rupandehi',
    ],
    localities: [
      'Traffic Chowk',
      'Kalikanagar',
      'Devinagar',
      'Golpark',
      'Milan Chowk',
      'Amarpath',
      'Tilottama',
      'Manigram',
    ],
    deliveryEstimate: '2-3 days',
    intro: [
      'Butwal has quietly become one of Nepal’s most active thrift towns. What started as a handful of Instagram sellers around Traffic Chowk and Kalikanagar posting weekend hauls has grown into a proper secondhand scene stretching down through Devinagar, Golpark and out into Tilottama and Manigram. Thriftverse gives those sellers a real storefront instead of a comment section, and gives you a way to see what is actually available in Butwal right now.',
      'Every listing below comes from a seller based in the Butwal-Rupandehi corridor. You pay through eSewa or cash on delivery, and NCM moves the parcel, so you can buy from a Butwal seller whether you are in Butwal, Bhairahawa, Kathmandu or anywhere else in Nepal. If you are local, most orders land within a couple of days.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Butwal?',
        answer:
          'Butwal’s thrift scene runs from Traffic Chowk and Kalikanagar through Devinagar and Golpark, with more sellers out in Tilottama and Manigram. On Thriftverse you can browse every verified Butwal seller in one place and order online instead of chasing Instagram DMs.',
      },
      {
        question: 'How much does thrift clothing cost in Butwal?',
        answer:
          'Most preloved clothing from Butwal sellers falls between NPR 300 and NPR 1,500. Branded jackets, denim and vintage pieces run higher, typically NPR 1,500 to NPR 4,000 depending on the label and condition.',
      },
      {
        question: 'Do Butwal thrift sellers deliver outside Butwal?',
        answer:
          'Yes. Every Thriftverse order ships through NCM, which covers all of Nepal. Butwal sellers regularly ship to Kathmandu, Pokhara and Bhairahawa. Local Butwal delivery is usually 2-3 days.',
      },
      {
        question: 'Can I sell my own clothes in Butwal?',
        answer:
          'Yes. Download the Thriftverse app, open a free store, and you get your own address at yourname.thriftverse.shop. There is no listing fee and no monthly fee. Thriftverse only takes a small commission when something sells.',
      },
    ],
  },
  {
    slug: 'kathmandu',
    name: 'Kathmandu',
    district: 'Kathmandu',
    province: 'Bagmati',
    geo: { lat: 27.7172, lng: 85.324 },
    aliases: [
      'kathmandu',
      'ktm',
      'kamaladi',
      'koteshwor',
      'koteshwar',
      'baneshwor',
      'sinamangal',
      'thamel',
      'chabahil',
      'boudha',
      'bouddha',
      'kalanki',
      'balaju',
      'gongabu',
      'samakhusi',
      'maharajgunj',
      'ratnapark',
      'swayambhu',
      'budhanilkantha',
      'tokha',
      'kirtipur',
      'gaushala',
      'dillibazar',
      'putalisadak',
      'naxal',
      'lazimpat',
      'jorpati',
      'basundhara',
      'chandragiri',
      'sitapaila',
      'kalimati',
      'teku',
      'sundhara',
      'anamnagar',
      'baluwatar',
      // Spelling variants seen in real seller addresses.
      'samakhushi',
      'buddhanilkantha',
      'swoyambhu',
      'swymbhu',
      'kathamandu',
      // Additional toles present in production data.
      'thapathali',
      'sankhamul',
      'shankhamul',
      'kuleshwor',
      'kuleswor',
      'kapan',
      'gyaneswor',
      'gyaneshwor',
      'maitidevi',
      'lainchaur',
      'gairidhara',
      'panipokhari',
      'pepsicola',
      'bafal',
      'dallu',
      'sanobharyang',
      'thankot',
      'dahchok',
      'kakani',
      'narayantar',
      'sorhakhutte',
      'narephant',
      'banyatar',
    ],
    localities: [
      'Thamel',
      'Baneshwor',
      'Koteshwor',
      'Kamaladi',
      'Chabahil',
      'Sinamangal',
      'Boudha',
      'Kalanki',
    ],
    deliveryEstimate: '1-2 days',
    intro: [
      'Kathmandu is where thrifting in Nepal went mainstream. Between the long-running secondhand racks around Thamel and Ason and the wave of Instagram curators posting drops out of Baneshwor, Koteshwor, Chabahil and Sinamangal, the valley now moves more preloved clothing than anywhere else in the country. The problem was never supply. It was that everything lived in stories that vanished in 24 hours.',
      'Thriftverse puts Kathmandu’s independent thrift sellers into permanent, searchable storefronts. Browse what is in stock right now across the valley, check condition notes and measurements before you commit, and pay by eSewa or cash on delivery. Most Kathmandu orders arrive within a day or two through NCM.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Kathmandu?',
        answer:
          'Kathmandu’s best-known physical thrift racks sit around Thamel, Ason and New Road, but most of the curated selling now happens online out of Baneshwor, Koteshwor, Chabahil and Sinamangal. Thriftverse collects those sellers into one browsable marketplace.',
      },
      {
        question: 'How much does thrift clothing cost in Kathmandu?',
        answer:
          'Street-market pieces start around NPR 200-500. Curated thrift and vintage from Kathmandu sellers on Thriftverse typically runs NPR 500 to NPR 2,500, with branded or genuinely vintage items going higher.',
      },
      {
        question: 'How fast is delivery inside Kathmandu Valley?',
        answer:
          'Orders from Kathmandu Valley sellers usually reach Kathmandu, Lalitpur and Bhaktapur addresses in 1-2 days via NCM. You get a tracking code by email as soon as the seller drops the parcel.',
      },
      {
        question: 'Is thrift shopping in Kathmandu safe to do online?',
        answer:
          'On Thriftverse every seller store is reviewed before it is listed, payment runs through eSewa or cash on delivery rather than direct bank transfers, and every order is tracked end to end. Return windows vary by category and are published on the refund policy page.',
      },
    ],
  },
  {
    slug: 'lalitpur',
    name: 'Lalitpur',
    district: 'Lalitpur',
    province: 'Bagmati',
    geo: { lat: 27.6644, lng: 85.3188 },
    aliases: [
      'lalitpur',
      'patan',
      'jawalakhel',
      'pulchowk',
      'kupondole',
      'sanepa',
      'satdobato',
      'imadol',
      'lagankhel',
      'ekantakuna',
      'bhaisepati',
      'godawari',
      'harisiddhi',
      'thecho',
      'chapagaun',
      'nakhipot',
      'dhapakhel',
      // Spelling variant plus additional toles from production data.
      'kupandole',
      'kumaripati',
      'gabahal',
      'lubhu',
      'gwarko',
      'nakhu',
      'lamatar',
      'hattiban',
      'mahalaxmisthan',
      'mahalaxmi',
      'tikathali',
    ],
    localities: [
      'Patan',
      'Jawalakhel',
      'Pulchowk',
      'Kupondole',
      'Sanepa',
      'Satdobato',
      'Lagankhel',
      'Bhaisepati',
    ],
    deliveryEstimate: '1-2 days',
    intro: [
      'Lalitpur’s thrift sellers skew toward the curated end: smaller drops, tighter editing, and a lot of vintage that never makes it to a market stall. Between Patan, Jawalakhel, Pulchowk, Sanepa and the newer clusters around Satdobato and Bhaisepati, it is one of the most consistent secondhand pockets in the valley.',
      'Everything here comes from Thriftverse sellers based in Lalitpur. Photos, measurements and honest condition notes are on every listing, payment is eSewa or cash on delivery, and NCM handles delivery across Nepal, usually next-day inside the valley.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Lalitpur?',
        answer:
          'Patan, Jawalakhel and Pulchowk hold most of Lalitpur’s secondhand shops, with online sellers spread through Sanepa, Kupondole, Satdobato and Bhaisepati. Thriftverse lists the online ones in one place.',
      },
      {
        question: 'Do Lalitpur sellers deliver to Kathmandu?',
        answer:
          'Yes. Lalitpur to Kathmandu is typically a 1-2 day NCM delivery, and sellers ship nationwide as well.',
      },
      {
        question: 'What kind of thrift can I find in Lalitpur?',
        answer:
          'Lalitpur sellers lean toward curated vintage, denim, jackets and branded pieces rather than bulk-market clothing, so expect smaller collections that are more heavily edited.',
      },
    ],
  },
  {
    slug: 'bhaktapur',
    name: 'Bhaktapur',
    district: 'Bhaktapur',
    province: 'Bagmati',
    geo: { lat: 27.671, lng: 85.4298 },
    aliases: [
      'bhaktapur',
      'jhaukhel',
      'madhyapur',
      'thimi',
      'suryabinayak',
      'katunje',
      'sallaghari',
      'changunarayan',
      'dudhpati',
      'sirutar',
      'balkot',
      'gundu',
      'nagarkot',
      'lokanthali',
      'jagati',
      'chyamsingh',
    ],
    localities: [
      'Bhaktapur Durbar Square area',
      'Thimi',
      'Suryabinayak',
      'Katunje',
      'Sallaghari',
      'Jhaukhel',
      'Balkot',
    ],
    deliveryEstimate: '1-2 days',
    intro: [
      'Bhaktapur’s thrift scene is smaller than Kathmandu’s but growing fast, concentrated around Thimi, Suryabinayak, Katunje and Sallaghari. Sellers here tend to run tight, seasonal drops rather than large permanent inventories.',
      'These are Thriftverse sellers based in Bhaktapur district. Pay by eSewa or cash on delivery, and NCM delivers across the valley in a day or two and nationwide within the week.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Bhaktapur?',
        answer:
          'Most Bhaktapur thrifting happens online through sellers around Thimi, Suryabinayak, Katunje and Sallaghari rather than through dedicated physical shops. Thriftverse lists the verified ones together.',
      },
      {
        question: 'Do Bhaktapur sellers ship across the valley?',
        answer:
          'Yes. NCM delivery from Bhaktapur to Kathmandu and Lalitpur is normally 1-2 days, and sellers ship anywhere in Nepal.',
      },
    ],
  },
  {
    slug: 'pokhara',
    name: 'Pokhara',
    district: 'Kaski',
    province: 'Gandaki',
    geo: { lat: 28.2096, lng: 83.9856 },
    aliases: [
      'pokhara',
      'lakeside',
      'ammbot',
      'baidam',
      'chipledhunga',
      'prithvi chowk',
      'mahendrapul',
      'srijana chowk',
      'bagar',
      'ranipauwa',
      'hemja',
      'lekhnath',
      'birauta',
      'zero kilometer',
      'kaski',
      'parsyang',
      'rambazar',
      'naghdhunga',
      'phokara',
      'setipakha',
    ],
    localities: [
      'Lakeside',
      'Chipledhunga',
      'Mahendrapul',
      'Prithvi Chowk',
      'Srijana Chowk',
      'Bagar',
      'Birauta',
    ],
    deliveryEstimate: '2-3 days',
    intro: [
      'Pokhara thrifting has always had an advantage: a steady stream of travel and outdoor gear passing through Lakeside alongside the usual secondhand clothing. Sellers around Lakeside, Chipledhunga and Mahendrapul mix vintage denim and jackets with the kind of trekking-adjacent pieces that are hard to find elsewhere in Nepal.',
      'Every listing here belongs to a Thriftverse seller based in Pokhara or greater Kaski. Order with eSewa or cash on delivery; NCM ships nationwide, with Pokhara-local delivery usually landing in 2-3 days.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Pokhara?',
        answer:
          'Lakeside is the traditional centre for secondhand and vintage in Pokhara, with more sellers around Chipledhunga, Mahendrapul and Prithvi Chowk. Thriftverse brings the online ones into a single storefront you can browse by category.',
      },
      {
        question: 'Can I find secondhand outdoor and trekking gear in Pokhara?',
        answer:
          'Often, yes. Pokhara sellers list more jackets, fleeces and outdoor pieces than sellers elsewhere in Nepal because of the trekking traffic through Lakeside. Check the Clothing and Sports categories.',
      },
      {
        question: 'How long does delivery from Pokhara take?',
        answer:
          'NCM typically delivers Pokhara orders within Pokhara in 2-3 days, and to Kathmandu in roughly 3-4 days.',
      },
    ],
  },
  {
    slug: 'chitwan',
    name: 'Chitwan',
    district: 'Chitwan',
    province: 'Bagmati',
    geo: { lat: 27.6768, lng: 84.436 },
    aliases: [
      'chitwan',
      'bharatpur',
      'narayangarh',
      'narayangadh',
      'ratnanagar',
      'tandi',
      'sauraha',
      'khairahani',
      'madi',
      'rapti',
    ],
    localities: [
      'Bharatpur',
      'Narayangarh',
      'Ratnanagar',
      'Tandi',
      'Sauraha',
      'Khairahani',
    ],
    deliveryEstimate: '2-3 days',
    intro: [
      'Chitwan’s secondhand market runs through Bharatpur and Narayangarh, with sellers spread out toward Ratnanagar, Tandi and Sauraha. It sits on the main east-west corridor, which makes it one of the easier places in Nepal to both buy and ship preloved clothing.',
      'These listings come from Thriftverse sellers in Chitwan district. eSewa or cash on delivery, NCM shipping nationwide, and local Chitwan delivery in roughly 2-3 days.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Chitwan?',
        answer:
          'Bharatpur and Narayangarh hold most of Chitwan’s secondhand trade, with additional sellers around Ratnanagar and Tandi. Thriftverse lists verified Chitwan sellers in one marketplace.',
      },
      {
        question: 'Do Chitwan sellers ship to Kathmandu and Pokhara?',
        answer:
          'Yes. Chitwan sits on the main highway corridor, so NCM delivery to Kathmandu or Pokhara is usually 2-4 days.',
      },
    ],
  },
  {
    slug: 'biratnagar',
    name: 'Biratnagar',
    district: 'Morang',
    province: 'Koshi',
    geo: { lat: 26.4525, lng: 87.2718 },
    aliases: [
      'biratnagar',
      'morang',
      'rangeli',
      'urlabari',
      'belbari',
      'pathari',
      'letang',
      'tinpaini',
      'traffic chowk biratnagar',
    ],
    localities: ['Main Road', 'Tinpaini', 'Rangeli Road', 'Urlabari', 'Belbari'],
    deliveryEstimate: '3-4 days',
    intro: [
      'Biratnagar is the commercial centre of eastern Nepal, and its secondhand trade reflects that: steady supply, strong demand, and a growing group of online sellers working outside the traditional market stalls.',
      'Everything below comes from Thriftverse sellers in Biratnagar and greater Morang. Pay with eSewa or cash on delivery, and NCM handles delivery to the rest of Nepal.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Biratnagar?',
        answer:
          'Biratnagar’s secondhand clothing is concentrated around the Main Road and Tinpaini market areas, with online sellers spread across Morang. Thriftverse lists the verified online ones together.',
      },
      {
        question: 'How long does delivery to Biratnagar take?',
        answer:
          'NCM delivery from Kathmandu to Biratnagar is typically 3-4 days. Orders from sellers already based in Biratnagar arrive faster.',
      },
    ],
  },
  {
    slug: 'birgunj',
    name: 'Birgunj',
    district: 'Parsa',
    province: 'Madhesh',
    geo: { lat: 27.0104, lng: 84.877 },
    aliases: [
      'birgunj',
      'birganj',
      'parsa',
      'adarshnagar',
      'chhapkaiya',
      'ranighat',
      'murli',
      'pokhariya',
    ],
    localities: ['Adarshnagar', 'Chhapkaiya', 'Ranighat', 'Murli', 'Ghantaghar area'],
    deliveryEstimate: '3-4 days',
    intro: [
      'Birgunj’s position on the Indian border makes it one of the busiest trade points in Nepal, and secondhand clothing has always moved through it. The online thrift scene here is newer but growing quickly around Adarshnagar and Chhapkaiya.',
      'These are Thriftverse sellers based in Birgunj and Parsa. eSewa or cash on delivery, with NCM shipping nationwide.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Birgunj?',
        answer:
          'Most of Birgunj’s secondhand clothing trade sits around Ghantaghar, Adarshnagar and Chhapkaiya. Thriftverse collects verified Birgunj sellers into a single online storefront.',
      },
      {
        question: 'Does Thriftverse deliver to Birgunj?',
        answer:
          'Yes. NCM covers Birgunj, and delivery from Kathmandu-based sellers usually takes 3-4 days.',
      },
    ],
  },
  {
    slug: 'dharan',
    name: 'Dharan',
    district: 'Sunsari',
    province: 'Koshi',
    geo: { lat: 26.8065, lng: 87.2846 },
    aliases: [
      'dharan',
      'sunsari',
      'itahari',
      'inaruwa',
      'bhanu chowk',
      'putali line',
      'chatara',
      'dharan bazar',
    ],
    localities: ['Bhanu Chowk', 'Putali Line', 'Chata Chowk', 'Itahari', 'Inaruwa'],
    deliveryEstimate: '3-4 days',
    intro: [
      'Dharan has a long-running secondhand market culture and one of the strongest streetwear followings outside the valley, which makes it a natural fit for online thrifting. Sellers cluster around Bhanu Chowk and Putali Line, with more coming out of nearby Itahari.',
      'Listings here come from Thriftverse sellers in Dharan and greater Sunsari. eSewa or cash on delivery, NCM delivery nationwide.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Dharan?',
        answer:
          'Bhanu Chowk and Putali Line are the traditional secondhand areas in Dharan, with online sellers spread through Dharan and Itahari. Thriftverse lists the verified online sellers in one place.',
      },
      {
        question: 'How long does delivery to Dharan take?',
        answer:
          'NCM typically delivers to Dharan in 3-4 days from Kathmandu, and faster from sellers already in eastern Nepal.',
      },
    ],
  },
  {
    slug: 'bhairahawa',
    name: 'Bhairahawa',
    district: 'Rupandehi',
    province: 'Lumbini',
    geo: { lat: 27.5083, lng: 83.4506 },
    aliases: [
      'bhairahawa',
      'bhairahwa',
      'siddharthanagar',
      'siddhartha nagar',
      'buddhachowk',
      'buddha chowk',
      'belahiya',
      'murgiya',
    ],
    localities: [
      'Buddha Chowk',
      'Milan Chowk',
      'Bank Road',
      'Belahiya',
      'Siddharthanagar',
    ],
    deliveryEstimate: '2-3 days',
    intro: [
      'Bhairahawa sits on the Indian border twenty-odd kilometres south of Butwal, and the two towns share a thrift scene more than they compete over one. Sellers here list from around Buddha Chowk, Bank Road and out toward Belahiya, and the border traffic means imported secondhand clothing turns up here early.',
      'These are Thriftverse sellers based in Bhairahawa and Siddharthanagar. Pay by eSewa or cash on delivery, and NCM delivers nationwide, and locally it is usually a couple of days.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Bhairahawa?',
        answer:
          'Bhairahawa’s secondhand trade runs through Buddha Chowk, Bank Road and the Belahiya side toward the border. Thriftverse lists the online sellers based in Bhairahawa and Siddharthanagar in one place.',
      },
      {
        question: 'Is thrift cheaper in Bhairahawa than Kathmandu?',
        answer:
          'Usually slightly, yes. Bhairahawa and Butwal sellers tend to price a little below Kathmandu for comparable pieces, largely because demand is lower and stock arrives closer to the border.',
      },
      {
        question: 'Can I order from Butwal sellers to Bhairahawa?',
        answer:
          'Yes. Butwal and Bhairahawa are both in Rupandehi and NCM covers both, so delivery between them is typically 1-2 days.',
      },
    ],
  },
  {
    slug: 'birtamod',
    name: 'Birtamod',
    district: 'Jhapa',
    province: 'Koshi',
    geo: { lat: 26.6446, lng: 87.9877 },
    aliases: [
      'birtamod',
      'birtamode',
      'jhapa',
      'damak',
      'dhulabari',
      'mangalbare',
      'kakarbhitta',
      'kakarvitta',
      'bhadrapur',
    ],
    localities: ['Birtamod Bazar', 'Damak', 'Dhulabari', 'Mangalbare', 'Bhadrapur'],
    deliveryEstimate: '3-4 days',
    intro: [
      'Birtamod anchors the thrift trade across Jhapa, with sellers spread out through Damak, Dhulabari and Mangalbare. The eastern border corridor gets a steady supply of imported secondhand clothing, and the online scene here has grown quickly off the back of it.',
      'Everything below comes from Thriftverse sellers in Birtamod and greater Jhapa. eSewa or cash on delivery, with NCM shipping to the rest of Nepal.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Birtamod and Jhapa?',
        answer:
          'Birtamod Bazar is the centre of Jhapa’s secondhand trade, with more sellers around Damak, Dhulabari and Mangalbare. Thriftverse lists the verified online sellers together.',
      },
      {
        question: 'How long does delivery to Jhapa take?',
        answer:
          'NCM delivery from Kathmandu to Birtamod and the rest of Jhapa is typically 3-4 days. Orders from sellers already in eastern Nepal arrive faster.',
      },
    ],
  },
  {
    slug: 'nepalgunj',
    name: 'Nepalgunj',
    district: 'Banke',
    province: 'Lumbini',
    geo: { lat: 28.05, lng: 81.6167 },
    aliases: [
      'nepalgunj',
      'nepalganj',
      'banke',
      'kohalpur',
      'bageshwori',
      'dhambojhi',
      'surkhet road',
    ],
    localities: ['Birendra Chowk', 'Dhambojhi', 'Bageshwori', 'Surkhet Road', 'Kohalpur'],
    deliveryEstimate: '4-5 days',
    intro: [
      'Nepalgunj anchors the mid-western thrift market, serving Banke, Bardiya and the districts further west that rarely get direct access to curated secondhand clothing.',
      'These are Thriftverse sellers based in Nepalgunj and Banke. Pay by eSewa or cash on delivery, and NCM handles the rest.',
    ],
    faqs: [
      {
        question: 'Where can I thrift in Nepalgunj?',
        answer:
          'Nepalgunj’s secondhand clothing trade runs through the Birendra Chowk and Dhambojhi market areas, plus a growing set of online sellers across Banke.',
      },
      {
        question: 'Does Thriftverse deliver to far-western Nepal?',
        answer:
          'Yes. NCM covers Nepalgunj and the surrounding districts. Delivery from Kathmandu-based sellers takes roughly 4-5 days.',
      },
    ],
  },
]

export const CITY_SLUGS = NEPAL_CITIES.map((c) => c.slug)

const CITY_BY_SLUG = new Map(NEPAL_CITIES.map((c) => [c.slug, c]))

export function getCityBySlug(slug: string): NepalCity | undefined {
  return CITY_BY_SLUG.get(slug.toLowerCase())
}

/**
 * Alias index, longest-first, so "tilottama" is tested before "rupandehi" and
 * "kalikanagar" before "butwal". Built once at module load.
 */
const ALIAS_INDEX: Array<{ alias: string; slug: string }> = NEPAL_CITIES.flatMap(
  (city) => city.aliases.map((alias) => ({ alias, slug: city.slug }))
).sort((a, b) => b.alias.length - a.alias.length)

/** Lowercase, strip punctuation and digits-to-boundaries so "Butwal-11,Devinagar"
 *  becomes "butwal 11 devinagar". */
function normalizeAddress(address: string): string {
  return ` ${address
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `
}

/**
 * Resolve a free-text seller address to a city slug, or null when it matches
 * nothing we have a page for. Tries whole-word matches first, then falls back to
 * a substring match for aliases long enough (6+ chars) to be unambiguous - that
 * fallback is what catches run-together values like "butwal11".
 */
export function resolveCitySlug(address: string | null | undefined): string | null {
  if (!address) return null
  const normalized = normalizeAddress(address)

  for (const { alias, slug } of ALIAS_INDEX) {
    if (normalized.includes(` ${alias} `)) return slug
  }

  const collapsed = normalized.replace(/\s+/g, '')
  for (const { alias, slug } of ALIAS_INDEX) {
    if (alias.length >= 6 && collapsed.includes(alias.replace(/\s+/g, ''))) {
      return slug
    }
  }

  return null
}

/**
 * District -> city. `seller_data.district` is a validated pick from the app's
 * 77-district list, so it is a far better signal than the free-text address and
 * is tried first. Districts absent here have no city page.
 */
const DISTRICT_TO_CITY: Record<string, string> = {
  kathmandu: 'kathmandu',
  lalitpur: 'lalitpur',
  bhaktapur: 'bhaktapur',
  kaski: 'pokhara',
  chitwan: 'chitwan',
  morang: 'biratnagar',
  sunsari: 'dharan',
  jhapa: 'birtamod',
  parsa: 'birgunj',
  banke: 'nepalgunj',
  rupandehi: 'butwal',
}

/** Districts holding more than one city page, where the address breaks the tie. */
const AMBIGUOUS_DISTRICTS = new Set(['rupandehi'])

interface ResolvableProfile {
  address: string | null
  seller_data?: unknown
}

function districtOf(profile: ResolvableProfile): string | null {
  const data = profile.seller_data
  if (!data || typeof data !== 'object') return null
  const district = (data as { district?: unknown }).district
  return typeof district === 'string' && district.trim()
    ? district.trim().toLowerCase()
    : null
}

/**
 * Resolve a seller to a city, preferring the structured district the mobile
 * onboarding collects and falling back to the free-text address matcher for
 * sellers who signed up before that field existed.
 */
export function resolveProfileCitySlug(
  profile: ResolvableProfile
): string | null {
  const fromAddress = resolveCitySlug(profile.address)
  const district = districtOf(profile)
  if (!district) return fromAddress

  const mapped = DISTRICT_TO_CITY[district]
  if (!mapped) return fromAddress

  // Rupandehi covers both Butwal and Bhairahawa; a specific address wins.
  if (AMBIGUOUS_DISTRICTS.has(district) && fromAddress) return fromAddress
  return mapped
}
