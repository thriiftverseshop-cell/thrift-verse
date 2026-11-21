export interface BlogStep {
  title: string;
  description: string;
  tip?: string;
  highlight?: string;
  /** Renders the shipping-label preview + download widget. Image URLs only. */
  labelUrl?: string;
  alternative?: string;
  /**
   * In-article link to a landing page. This is what carries readers (and
   * internal PageRank) from a guide into the matching city or category page,
   * so buyer guides should almost always have one.
   */
  link?: { href: string; label: string };
  /**
   * Renders a real <table>. Tables are the one snippet format the site had no
   * eligibility for at all - Google lifts them wholesale into a table snippet,
   * and AI engines quote them because the structure survives extraction where
   * a bulleted price range does not.
   */
  table?: {
    caption: string;
    columns: string[];
    rows: string[][];
  };
}

export interface Blog {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedAt: string;
  /**
   * Shorter title for the SERP, when the editorial headline runs past the
   * ~60-character display budget. The on-page H1 keeps the full headline.
   */
  metaTitle?: string;
  /**
   * Last substantive edit. Without it dateModified equals datePublished in the
   * BlogPosting schema, which tells search engines the page has never been
   * touched since the day it shipped.
   */
  updatedAt?: string;
  author: string;
  coverEmoji: string;
  intro: string;
  steps: BlogStep[];
  conclusion: string;
  /**
   * Rendered as a visible Q&A block and emitted as FAQPage schema. Question
   * headings with a tight answer underneath are what wins People Also Ask and
   * voice results; prose alone does not qualify.
   */
  faqs?: { question: string; answer: string }[];
}

export const blogs: Blog[] = [
  {
    slug: 'how-to-handle-orders',
    title: 'How to Handle Orders as a Thriftverse Seller',
    excerpt:
      'A step-by-step guide for store owners on receiving, packing, and shipping orders through Thriftverse and NCM delivery.',
    category: 'Seller Guide',
    readTime: '5 min read',
    publishedAt: 'February 21, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '📦',
    intro: `When a buyer places an order on Thriftverse, you become responsible for getting that item safely to their doorstep. Don't worry - we've made the process simple. This guide walks you through every step, from the moment you receive the order to the moment it's on its way via NCM.`,
    steps: [
      {
        title: 'Receive the Order Notification',
        description:
          "When someone purchases from your store, you'll instantly receive both an email and a push notification on your Thriftverse mobile app. This confirms that a buyer has placed an order and is waiting for their item.",
        tip: 'Make sure notifications are enabled in the Thriftverse app settings so you never miss a sale.',
      },
      {
        title: 'View the Order in the App',
        description:
          "Open the Thriftverse app and go to the Orders section from the bottom navigation. Here you'll see all your active and past orders. Tap on the new order to view the buyer's details, the items ordered, and the delivery address.",
      },
      {
        title: "Use 'Move to NCM' in the App",
        description:
          "On the Order Details page, tap the 'Move to NCM' button. This automatically creates the shipment order on the NCM portal using your Thriftverse Vendor ID (37588) - so NCM already has your order registered before you arrive at the branch. You don't need to provide your Vendor ID manually at the counter.",
        tip: 'Do this before heading to the NCM branch so the staff can instantly locate your order.',
        highlight:
          "The 'Move to NCM' button registers your order on the NCM portal automatically - no manual entry needed at the counter.",
      },
      {
        title: 'Pack the Order',
        description:
          'Carefully pack the item(s) using your own packaging materials - a box, bubble wrap, or a sturdy bag that protects the product during transit. Make sure the item is secure and cannot shift around inside the package.',
        tip: 'Use clean, presentable packaging. Your packaging reflects your brand and creates a great unboxing experience for the buyer.',
      },
      {
        title: 'Download and Fill the Shipping Label',
        description:
          'From the Order Details page in the Thriftverse app, download the Thriftverse shipping label. Print it out and fill in the required fields - especially the Order ID, which must be clearly and legibly written on the label. You can preview the label below before downloading.',
        highlight:
          'The Order ID must be clearly written on the shipping label - NCM will use this to register your shipment.',
        labelUrl: '/images/shipping-label.png',
        alternative:
          "Don't want to use the Thriftverse label? Simply write your NCM Order ID (received after tapping 'Move to NCM') clearly on the package itself - NCM can identify your shipment using just the Order ID.",
      },
      {
        title: 'Visit Your Nearest NCM Branch',
        description:
          "Take your packed and labelled package to the nearest NCM (Nepal Can Move) branch. NCM is Thriftverse's official delivery partner for shipping orders across Nepal. Since you've already registered via the app, just show your Order ID to the staff.",
      },
      {
        title: 'Confirm Your Order ID at the Counter',
        description:
          'At the NCM counter, hand over your package and confirm your Order ID with the staff. Since you already used "Move to NCM" in the app, your shipment is pre-registered in their system. The staff will quickly locate it and generate the official NCM shipment label.\n\n• Order ID: (as written on your shipping label)\n\nIf asked, you can also provide the Thriftverse Vendor ID: 37588.',
        highlight:
          'Thriftverse Vendor ID: 37588 - keep this as a backup in case the staff needs it.',
      },
      {
        title: 'Attach the NCM Label and Hand Over',
        description:
          'NCM will print their own shipment label for your package. Stick it on the package as instructed by the NCM staff, then hand it over. Your order is now officially in transit and on its way to the buyer!',
      },
    ],
    conclusion: `Once the package is handed over to NCM, you can track the delivery progress directly from the Order Details page in the Thriftverse app. Your buyer will also receive tracking updates as the order moves through the delivery network. That's all there is to it - keep selling and keep thrifting!`,
  },
  {
    slug: 'payment-and-pricing',
    title: 'Payments & Pricing - Honest, Simple, and Only When You Earn',
    excerpt:
      'No subscriptions, no monthly fees. Thriftverse takes a small 5% commission only after you make a sale - and here is exactly where every rupee goes.',
    category: 'Pricing',
    readTime: '4 min read',
    publishedAt: 'February 21, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '💰',
    intro: `We built Thriftverse for sellers who are just starting out - people who shouldn't have to pay to try. That's why we have no subscription plans, no listing fees, and no monthly charges. You only ever pay us anything when you successfully make a sale. And even then, we want you to know exactly where that 5% goes - because you deserve to.`,
    steps: [
      {
        title: 'Zero Fees to Get Started',
        description:
          'Creating your store on Thriftverse is completely free. Listing your products is free. Having a storefront link you can share with your customers is free. There are no trial periods, no credit card required, and no hidden costs just to be on the platform.\n\nYou can list as many products as you want and run your store for as long as you want - without paying a single rupee until you make your first sale.',
        highlight:
          'You only pay Thriftverse when a customer successfully places and pays for an order.',
      },
      {
        title: 'Just 5% Commission - Only After You Earn',
        description:
          "When a buyer completes a purchase from your store, Thriftverse deducts a 5% commission from the order total. That's it. No other charges.\n\nThis 5% isn't profit we pocket - it's divided across real services that are actively working for you every day. Here's exactly how it's used.",
        tip: 'A 5% commission on a Rs. 1,000 order means you receive Rs. 950. On a Rs. 5,000 order, you receive Rs. 4,750.',
      },
      {
        title: '2% Goes to eSewa - Not to Us',
        description:
          "Every order on Thriftverse is processed securely through eSewa, Nepal's most trusted digital payment gateway. eSewa charges a 2% transaction fee on every payment they process - this is their standard rate, not something Thriftverse marks up or profits from.\n\nWe simply pass it through transparently. Your buyers get a secure, familiar checkout experience, and you get the confidence that every payment is protected.",
        highlight:
          'This 2% goes entirely to eSewa. Thriftverse receives nothing from this portion.',
      },
      {
        title: 'We Cover Shipping - Including Failed COD Deliveries',
        description:
          "Shipping in Nepal is unpredictable. Sometimes a buyer places a Cash on Delivery order and isn't available to receive it. The package gets returned. That return journey costs money - and we believe that's not your burden to carry.\n\nThriftverse absorbs the return shipping cost on failed COD deliveries. You packed the order, you did your part - you shouldn't be penalised because a customer wasn't home.",
        tip: 'This coverage applies to genuine failed deliveries. Our team reviews return cases to keep things fair for everyone.',
        highlight:
          "If a COD order is returned because the customer didn't receive it, Thriftverse covers the return shipping fee - not you.",
      },
      {
        title: 'Free Ad Promotion on Your Products (~0.5%)',
        description:
          "A small portion of the commission - roughly 0.5% per order - goes towards running ads and promotional campaigns for Thriftverse products. This means your listings get exposure on external platforms and search engines, reaching buyers who wouldn't have found you otherwise.\n\nYou're not paying for ads separately. You're not managing campaigns or setting budgets. It's built into the platform - and it works in the background to bring more buyers to your store.",
        tip: 'Products with good photos and complete descriptions tend to perform better in our ad campaigns.',
      },
      {
        title: 'What You Actually Keep',
        description:
          "Let's make this real. On a Rs. 1,000 order:\n\n• You receive: Rs. 950\n• eSewa fee (2%): Rs. 20 - paid to eSewa\n• Shipping & service (3%): Rs. 30 - covers delivery, COD protection, and ads\n\nYou listed for free. You got promoted for free. Your COD risk was covered for free. And you keep 95% of every sale you make.",
        highlight:
          'You keep 95% of every successful order. No subscriptions. No surprises.',
      },
    ],
    conclusion: `We're not here to take a cut and disappear. Every rupee of that 5% is doing something real - protecting your orders, processing payments securely, and putting your products in front of more buyers. Thriftverse only grows when you grow, so it's in our interest to make sure every seller on the platform succeeds. Sell freely, ship confidently, and keep what you earn.`,
  },

  // ---------------------------------------------------------------------
  // Buyer-intent guides.
  //
  // The two posts above are seller operations content. Nothing here answered
  // what people actually search for - "where to thrift in Butwal", "how much do
  // thrift clothes cost in Nepal" - which is the gap competitors were ranking
  // in. Each post below targets one of those queries and links into the
  // matching /thrift-store/[city] or /thrift/[category] landing page.
  //
  // Prices are stated as observed ranges, not guarantees. Keep them that way.
  // ---------------------------------------------------------------------

  {
    slug: 'thrift-shopping-in-butwal',
    title: 'Thrift Shopping in Butwal: Where to Buy Preloved Clothes',
    excerpt:
      'A guide to thrifting in Butwal - which areas to look in, what preloved clothes actually cost, and how to buy from Butwal sellers online.',
    category: 'Buyer Guide',
    readTime: '6 min read',
    publishedAt: 'August 4, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '🛍️',
    intro: `Butwal has grown into one of the most active thrift towns in Nepal, and most people still find out about it by accident - a friend's Instagram story, a stall spotted near Traffic Chowk. This guide pulls that together: where the thrift scene actually sits in Butwal, what you should expect to pay, and how to buy from Butwal sellers without chasing DMs.`,
    steps: [
      {
        title: 'Where the thrift scene sits in Butwal',
        description:
          "Butwal's secondhand trade clusters around a few areas. Traffic Chowk and Kalikanagar are the busiest, with Devinagar and Golpark close behind. The scene then spreads south and west into Tilottama and Manigram, where a lot of the newer online-first sellers are based.\n\nUnlike Kathmandu, Butwal has fewer dedicated physical thrift shops and proportionally more sellers who work through social media and now through their own storefronts. That means the best stock is often not visible from the street.",
        tip: 'If you are new to thrifting in Butwal, browsing online first tells you what is actually in stock right now, rather than what was in stock the day someone posted a story.',
      },
      {
        title: 'What preloved clothes cost in Butwal',
        description:
          'Prices in Butwal sit slightly below Kathmandu for comparable pieces. As a rough guide from listings on Thriftverse:\n\n• Everyday tops, tees and shirts: NPR 300 - 800\n• Dresses, skirts and trousers: NPR 500 - 1,500\n• Denim and jackets: NPR 800 - 2,500\n• Branded or genuine vintage outerwear: NPR 1,500 - 4,000\n\nCondition drives price more than brand does. A well-kept unbranded jacket often costs more than a branded one with visible wear, and honest sellers price accordingly.',
        highlight:
          'Most preloved clothing from Butwal sellers falls between NPR 300 and NPR 1,500.',
      },
      {
        title: 'Buying from Butwal sellers online',
        description:
          "Every Butwal seller on Thriftverse has their own storefront. You can see everything they currently have listed, with real photographs of the actual item and a condition note, instead of scrolling a feed hoping something is still available.\n\nPay by eSewa or choose cash on delivery. Orders ship through NCM, so a Butwal seller can send to you whether you are in Butwal, Bhairahawa, Tilottama or Kathmandu.",
        link: { href: '/thrift-store/butwal', label: 'Browse Butwal thrift sellers' },
        alternative:
          'Browse every Butwal seller and their current stock on the Butwal thrift page.',
      },
      {
        title: 'How long delivery takes',
        description:
          'Within Butwal and the surrounding Rupandehi area, NCM delivery from a local seller is usually 2-3 days. To Kathmandu it is typically 3-4 days. You get a tracking code by email as soon as the seller drops the parcel, so you are not guessing.',
      },
      {
        title: 'What to check before you buy',
        description:
          "Thrift is one-of-one, so there is no second chance if the fit is wrong. Before ordering:\n\n• Read the measurements, not just the size label - vintage sizing runs small and inconsistent\n• Look at every photograph, including the close-ups of any flaw\n• Check the condition note for pilling, fading, stains or repairs\n• Check the return window for the category - clothing is 2 days from delivery\n\nSellers are expected to disclose flaws. If something arrives materially different from the listing, that is a valid ground for return.",
        tip: 'Wash anything secondhand before the first wear, regardless of how clean it looks.',
      },
      {
        title: 'If you want to sell in Butwal instead',
        description:
          'Butwal has more people wanting to buy thrift than sellers listing it, which is a good position to start from. Opening a store on Thriftverse is free - you get your own address at yourname.thriftverse.shop, no listing fee and no monthly fee, and a 5% commission only when something sells.',
        alternative:
          'Sellers list through the Thriftverse mobile app and generate their NCM shipping labels from it.',
      },
    ],
    conclusion: `Butwal's thrift scene is real and growing, but it is scattered across Instagram accounts and stalls that are hard to find unless you already know where to look. Thriftverse collects the sellers into one place so you can see what is genuinely available in Butwal today, buy it with eSewa or cash on delivery, and have it delivered in a couple of days.`,
  },

  {
    slug: 'thrift-shopping-in-kathmandu',
    title: 'Thrift Shopping in Kathmandu: A Complete Guide',
    metaTitle: 'Thrift Shopping in Kathmandu',
    updatedAt: 'September 21, 2026',
    excerpt:
      'Where to thrift in Kathmandu, what preloved clothes cost across the valley, and how to buy from Kathmandu thrift sellers online.',
    category: 'Buyer Guide',
    readTime: '7 min read',
    publishedAt: 'August 3, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '🏔️',
    intro: `Kathmandu is where thrifting in Nepal went mainstream. Between the long-running secondhand racks around Thamel and Ason and the wave of curators posting drops out of Baneshwor, Koteshwor and Chabahil, the valley moves more preloved clothing than anywhere else in the country. The hard part was never supply - it was that most of it lived in stories that disappeared in 24 hours.`,
    steps: [
      {
        title: 'The two Kathmandu thrift scenes',
        description:
          "Kathmandu really has two overlapping markets.\n\nThe first is the physical one: the secondhand stalls and racks around Thamel, Ason and New Road. Cheap, high volume, and entirely dependent on turning up in person and digging.\n\nThe second is the curated online scene - sellers based across Baneshwor, Koteshwor, Chabahil, Sinamangal and Kalanki who source, clean, photograph and price pieces individually. Higher prices, far less digging, and everything documented before you buy.",
        tip: 'The two are not competitors. Plenty of the best online sellers source from the same markets and do the sorting work for you.',
      },
      {
        title: 'What thrift clothes cost in Kathmandu',
        description:
          'Street-market pieces in Kathmandu commonly start around NPR 200-500. Curated thrift from Kathmandu sellers on Thriftverse typically runs:\n\n• Tops, tees and shirts: NPR 400 - 1,000\n• Dresses, skirts and trousers: NPR 600 - 1,800\n• Denim and jackets: NPR 1,000 - 2,800\n• Branded or genuine vintage: NPR 1,500 - 4,000+\n\nThe gap between the two reflects real work - sorting, washing, measuring, photographing - not just a markup.',
        table: {
          caption: 'Curated thrift prices from Kathmandu sellers',
          columns: ['Item', 'Typical price (NPR)'],
          rows: [
            ['Tops, tees and shirts', '400 - 1,000'],
            ['Dresses, skirts and trousers', '600 - 1,800'],
            ['Denim and jackets', '1,000 - 2,800'],
            ['Branded or genuine vintage', '1,500 - 4,000+'],
            ['Street-market pieces (Thamel, Ason)', '200 - 500'],
          ],
        },
        highlight:
          'Expect NPR 200-500 at a market stall and NPR 500-2,500 for curated online thrift.',
      },
      {
        title: 'Buying from Kathmandu sellers online',
        description:
          'Every Kathmandu seller on Thriftverse has a permanent storefront listing everything they currently have. You see the actual item, its condition, and its measurements before committing. Payment is eSewa or cash on delivery.',
        link: { href: '/thrift-store/kathmandu', label: 'Browse Kathmandu thrift sellers' },
        alternative:
          'Browse every verified Kathmandu seller and their current stock on the Kathmandu thrift page.',
      },
      {
        title: 'Delivery inside the valley',
        description:
          'Orders from Kathmandu Valley sellers normally reach Kathmandu, Lalitpur and Bhaktapur addresses in 1-2 days through NCM. Cash on delivery is available, and a tracking code is emailed when the parcel is dropped.',
      },
      {
        title: 'What to look for in a good listing',
        description:
          "A listing worth buying from tells you what is wrong with the item, not just what is right. Look for:\n\n• Several photographs of the actual piece, including close-ups\n• A measured size, not only the label\n• An explicit condition note naming any fading, pilling, stains or repairs\n• A clear description of the material where it matters\n\nIf a listing shows one flattering photo and no condition note, that is worth a question before you order.",
        tip: 'Vintage and imported sizing rarely matches Nepali sizing. Always go by the measurements.',
      },
      {
        title: 'Beyond Kathmandu',
        description:
          'Kathmandu has the most sellers, but not the only ones. Lalitpur skews toward heavily curated vintage, Bhaktapur toward smaller seasonal drops, and Pokhara toward outdoor and trekking pieces. All of them ship through NCM, so you are not limited to your own city.',
        alternative:
          'Sellers everywhere in Nepal deliver nationwide - browse by city to see what each has.',
      },
    ],
    conclusion: `Thrifting in Kathmandu no longer means blocking out an afternoon for Thamel unless you want to. The valley's sellers are online, their stock is documented, and it is delivered to your door in a day or two. Dig in person when you feel like digging, and browse when you do not.`,
    faqs: [
      {
        question: 'Where can I thrift in Kathmandu?',
        answer:
          'Kathmandu has two overlapping scenes. The physical one is the secondhand stalls around Thamel, Ason and New Road - cheap, high volume, and dependent on digging in person. The online one is curated sellers across Baneshwor, Koteshwor, Chabahil, Sinamangal and Kalanki who sort, clean, photograph and measure each piece before listing it.',
      },
      {
        question: 'How much does thrift clothing cost in Kathmandu?',
        answer:
          'Street-market pieces commonly start around NPR 200-500. Curated online thrift from Kathmandu sellers runs NPR 400-1,000 for tops, NPR 600-1,800 for dresses and trousers, NPR 1,000-2,800 for denim and jackets, and NPR 1,500-4,000 and above for branded or genuine vintage.',
      },
      {
        question: 'How long does thrift delivery take inside Kathmandu Valley?',
        answer:
          'Orders from Kathmandu Valley sellers normally reach Kathmandu, Lalitpur and Bhaktapur addresses within 1-2 days through NCM. Cash on delivery is available and a tracking code is emailed when the parcel is dropped.',
      },
      {
        question: 'How do I know a Kathmandu thrift listing is trustworthy?',
        answer:
          'A listing worth buying from tells you what is wrong with the item, not only what is right. Look for several photographs of the actual piece including close-ups, a measured size rather than just the label, and an explicit condition note naming any fading, pilling or stains.',
      },
    ],
  },

  {
    slug: 'how-to-start-thrifting-in-nepal',
    title: 'How to Start Thrifting in Nepal: A Beginner’s Guide',
    metaTitle: 'How to Start Thrifting in Nepal',
    updatedAt: 'September 21, 2026',
    excerpt:
      'New to buying secondhand? How thrifting works in Nepal, what to expect on price and sizing, and how to avoid the mistakes that put beginners off.',
    category: 'Buyer Guide',
    readTime: '6 min read',
    publishedAt: 'August 2, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '🌱',
    intro: `Thrifting has gone from something people did quietly to one of the fastest-growing ways young Nepalis shop. If you have never bought secondhand before, the appeal is straightforward: better clothes for less money, pieces nobody else owns, and nothing new manufactured to get them. Here is how it actually works in Nepal.`,
    steps: [
      {
        title: 'Understand what "thrift" means here',
        description:
          "In Nepal, thrift covers a few different things: imported secondhand clothing sorted and resold, locally preloved pieces sold on by their owners, and genuine vintage. All of it is used, and all of it is one-of-one - when a piece sells, it is gone.\n\nThat scarcity is the main adjustment coming from regular retail. There is no restock, no other size, and no waiting for a sale.",
        tip: 'If you see something you like and it fits, decide quickly. Thrift stock does not wait.',
      },
      {
        title: 'Set your expectations on price',
        description:
          'Most preloved clothing in Nepal costs NPR 300-1,500. Branded jackets, denim and genuine vintage typically run NPR 1,500-4,000. Market stalls can go lower, from around NPR 200, in exchange for doing the sorting yourself.\n\nThrift is cheaper than new, but good thrift is not free. A seller who washed, measured, photographed and stored a piece has done real work, and that is reflected in the price.',
        highlight:
          'A realistic first budget is NPR 1,000-3,000, which will usually get you two or three solid pieces.',
      },
      {
        title: 'Learn to read measurements, not sizes',
        description:
          "This is the single biggest thing that separates people who enjoy thrifting from people who give up on it.\n\nSecondhand clothing comes from every decade and every market. A 'medium' from a 1990s American brand, a current Uniqlo medium, and a Nepali medium are three different garments. Size labels are close to meaningless across that spread.\n\nMeasure a garment you already own and like - chest, length, shoulder, waist - and compare against the measurements in the listing. Do that once and it serves you forever.",
        tip: 'Lay a well-fitting shirt flat and measure armpit to armpit. That single number filters out most bad buys.',
      },
      {
        title: 'Check condition honestly',
        description:
          'Used clothing has a history and good sellers say so. Read the condition note and look at the close-up photographs for fading, pilling, small holes, stains and repairs.\n\nSome wear is fine and even desirable - faded denim and softened cotton are why people want vintage. What matters is knowing before you buy, not being surprised after.',
      },
      {
        title: 'Buy somewhere with actual protection',
        description:
          "Most thrift buying in Nepal still happens over Instagram DMs and direct bank transfers, which leaves you with no record and no recourse.\n\nOn Thriftverse, seller stores are reviewed before listing, you pay by eSewa or cash on delivery rather than transferring to a personal account, every order is tracked through NCM, and return windows are published by category rather than made up per seller.",
        link: { href: '/', label: 'Browse the marketplace' },
        alternative:
          'Browse the marketplace to see what is available across Nepal right now.',
      },
      {
        title: 'Start with the categories that are hardest to get wrong',
        description:
          'If you are nervous about fit, start with things where fit matters least: bags, jackets worn loose, accessories, and books. They are also the categories where secondhand quality holds up best - a well-made bag outlasts several cheap new ones.\n\nOnce you have a feel for how listings describe condition, move on to fitted clothing.',
      },
      {
        title: 'Wash everything first',
        description:
          'Sellers are expected to clean items before listing, and most do. Wash anything secondhand before the first wear anyway. It costs you one cycle and removes the only real hygiene concern people raise about thrifting.',
      },
    ],
    conclusion: `Thrifting rewards a small amount of upfront effort: learn your measurements, read condition notes properly, and buy somewhere that tracks your order. Do that and you will spend less, wear better clothes, and keep perfectly good garments out of a landfill. Start small, and give the first few pieces a chance to convince you.`,
    faqs: [
      {
        question: 'How do I start thrifting in Nepal as a beginner?',
        answer:
          'Start by learning to read measurements rather than size labels, set a realistic first budget of NPR 1,000-3,000, and buy from listings that photograph the actual item and state its condition. Every thrift piece is one-of-one, so when something fits and you like it, decide quickly - there is no restock.',
      },
      {
        question: 'How much should a beginner budget for thrifting?',
        answer:
          'NPR 1,000-3,000 is a realistic first budget and will usually get you two or three solid pieces. Most preloved clothing in Nepal costs NPR 300-1,500, while branded jackets, denim and genuine vintage run NPR 1,500-4,000.',
      },
      {
        question: 'How do I know what size to buy when thrifting?',
        answer:
          'Do not trust the size label. Secondhand clothing comes from every decade and market, so a 1990s American medium, a current Uniqlo medium and a Nepali medium are three different garments. Measure a garment you already own and like - chest, length, shoulder, waist - and compare it against the measurements in the listing.',
      },
      {
        question: 'Is secondhand clothing in Nepal clean and safe to buy?',
        answer:
          'Reputable sellers wash and inspect items before listing them, and good listings state condition honestly, naming any fading, pilling or stains rather than hiding them. Read the condition note and look closely at the close-up photographs before buying.',
      },
    ],
  },

  {
    slug: 'thrift-clothing-prices-in-nepal',
    title: 'What Thrift Clothes Cost in Nepal: A Price Guide',
    metaTitle: 'What Thrift Clothes Cost in Nepal',
    excerpt:
      'Realistic price ranges for preloved clothing, shoes, bags and accessories in Nepal - and what actually drives the difference.',
    category: 'Buyer Guide',
    readTime: '5 min read',
    publishedAt: 'August 1, 2026',
    updatedAt: 'September 21, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '💸',
    intro: `"How much should this cost?" is the question that stops most people from buying their first thrift piece. There is no price tag convention in secondhand, and the same jacket can be NPR 800 at a stall and NPR 3,000 from a curator. Here is what the ranges actually look like in Nepal, and what explains the gap.`,
    steps: [
      {
        title: 'How much do thrift clothes cost in Nepal?',
        description:
          'Preloved clothing in Nepal typically runs NPR 300 to 2,800, depending on the garment and its condition. Tees and shirts sit at the bottom of that range; jackets and outerwear at the top. Branded or genuine vintage outerwear goes above it.',
        table: {
          caption: 'Preloved clothing price ranges in Nepal',
          columns: ['Item', 'Typical price (NPR)'],
          rows: [
            ['Tees, tops and shirts', '300 - 1,000'],
            ['Dresses and skirts', '500 - 1,800'],
            ['Trousers and jeans', '600 - 2,000'],
            ['Jackets and outerwear', '800 - 2,800'],
            ['Branded or vintage outerwear', '1,500 - 4,000+'],
          ],
        },
        link: { href: '/thrift/clothing', label: 'See preloved clothing listed now' },
        alternative: 'See what preloved clothing is currently listed and at what price.',
      },
      {
        title: 'How much do secondhand shoes cost in Nepal?',
        description:
          'Secondhand footwear in Nepal runs NPR 500 to 6,000. This is where thrifting saves the most in absolute terms, because new branded shoes carry heavy import pricing.\n\nSole condition matters more than anything else. A branded pair with a worn sole is worth far less than the label suggests.',
        table: {
          caption: 'Secondhand shoe price ranges in Nepal',
          columns: ['Item', 'Typical price (NPR)'],
          rows: [
            ['Everyday shoes and sandals', '500 - 1,500'],
            ['Sneakers', '1,000 - 3,500'],
            ['Branded sneakers and boots', '2,500 - 6,000'],
          ],
        },
        link: { href: '/thrift/shoes', label: 'See secondhand shoes listed now' },
      },
      {
        title: 'What do preloved bags and accessories cost?',
        description:
          'Preloved bags and accessories in Nepal run NPR 200 to 2,500. Bags hold their structure far better than clothing does, which makes them one of the safest secondhand buys.',
        table: {
          caption: 'Preloved bag and accessory price ranges in Nepal',
          columns: ['Item', 'Typical price (NPR)'],
          rows: [
            ['Everyday bags and totes', '500 - 1,800'],
            ['Backpacks and travel bags', '800 - 2,500'],
            ['Belts, scarves, sunglasses', '200 - 1,000'],
            ['Watches and fashion jewellery', '300 - 2,500'],
          ],
        },
        link: { href: '/thrift/accessories', label: 'See bags and accessories listed now' },
      },
      {
        title: 'What actually drives the price of a thrift item?',
        description:
          "In rough order of importance:\n\n1. Condition. A pristine unbranded piece regularly beats a worn branded one.\n2. How much work the seller did. Sorted, washed, measured and photographed costs more than a pile on a table - because it is worth more.\n3. Scarcity. Genuine vintage and pieces that were never sold in Nepal command a premium.\n4. Brand. It matters, but far less than people expect, and only alongside condition.",
        highlight:
          'Condition beats brand. Almost every overpriced thrift listing is a brand name attached to a tired garment.',
      },
      {
        title: 'Do thrift prices differ between Nepali cities?',
        description:
          'Kathmandu tends to sit slightly above the national range because demand is highest there. Butwal, Chitwan and the eastern cities usually run a little below for comparable pieces. Pokhara skews toward outdoor and trekking gear, which prices on its own logic.\n\nBecause every order ships nationwide through NCM, you are not restricted to your own city if another one has better stock.',
      },
      {
        title: 'Are there any hidden fees when buying thrift online?',
        description:
          'Worth stating plainly: there is no delivery surprise waiting at checkout beyond what the listing shows, no subscription, and no charge for browsing. You pay for the item and its delivery, by eSewa or cash on delivery.',
      },
    ],
    conclusion: `Use these ranges as a sanity check rather than a rulebook. If something sits well above the range, the listing should explain why - genuine vintage, a rare piece, excellent condition. If it sits well below, look harder at the photographs. The market in Nepal is still young enough that both bargains and overpricing are common.`,
    faqs: [
      {
        question: 'How much do thrift clothes cost in Nepal?',
        answer:
          'Most preloved clothing in Nepal costs between NPR 300 and 2,800. Tees and shirts run NPR 300-1,000, dresses NPR 500-1,800, jeans NPR 600-2,000 and jackets NPR 800-2,800. Branded or genuine vintage outerwear goes to NPR 4,000 and above.',
      },
      {
        question: 'Is thrift shopping actually cheaper than buying new in Nepal?',
        answer:
          'For footwear and outerwear, substantially - new branded shoes carry heavy import pricing, while a comparable secondhand pair runs NPR 2,500-6,000. For basic tees the gap is narrower, so the saving comes mostly from quality at a given price rather than the price alone.',
      },
      {
        question: 'Why do two similar thrift items have very different prices?',
        answer:
          'Condition first, then how much work the seller did. A pristine unbranded piece regularly beats a worn branded one, and a garment that has been sorted, washed, measured and photographed properly is worth more than one photographed on a pile. Brand matters less than most people expect.',
      },
      {
        question: 'Are thrift clothes cheaper outside Kathmandu?',
        answer:
          'Slightly. Kathmandu sits a little above the national range because demand is highest there, while Butwal, Chitwan and the eastern cities usually run a little below for comparable pieces. Since every order ships nationwide through NCM, you are not restricted to your own city.',
      },
    ],
  },

  {
    slug: 'how-to-sell-preloved-clothes-online-in-nepal',
    title: 'How to Sell Preloved Clothes Online in Nepal',
    excerpt:
      'Turning a wardrobe clear-out into a real thrift store - what to list, how to photograph and price it, and how orders and delivery actually work.',
    category: 'Seller Guide',
    readTime: '7 min read',
    publishedAt: 'July 31, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '📸',
    intro: `Plenty of people in Nepal already sell preloved clothes over Instagram. It works until it does not: DMs get lost, buyers ask if things are still available three weeks later, and payment means sending a bank account number to a stranger. This guide covers how to move from that to a proper storefront, and what actually sells.`,
    steps: [
      {
        title: 'Decide what is worth listing',
        description:
          'Not everything in a clear-out is worth a listing. Good candidates:\n\n• Pieces in genuinely good condition, or with character wear that suits the item\n• Anything branded, imported or vintage\n• Outerwear, denim, bags and shoes - these hold value best\n• Items that simply do not fit you, rather than items that wore out\n\nSet aside anything with damage you would not accept yourself. A store with ten honest listings outperforms one with forty questionable ones.',
        tip: 'Start with 10-15 of your strongest pieces rather than listing everything at once.',
      },
      {
        title: 'Photograph it properly',
        description:
          "Photographs do almost all the selling in thrift, because the buyer cannot touch the item.\n\n• Shoot in daylight, near a window, with no filter\n• Use a plain background - a wall or a bedsheet is fine\n• Take a full-item shot, a fabric close-up, the label, and a close-up of every flaw\n• Show it worn or laid flat consistently across your store\n\nPhotographing a flaw does not lose you the sale. It prevents the return.",
        highlight:
          'Listings with clear, honest photographs of flaws get fewer returns and better reviews.',
      },
      {
        title: 'Write measurements, not just sizes',
        description:
          'Lay the garment flat and record chest or bust, length, shoulder width, and waist where relevant. Secondhand sizing is inconsistent across decades and markets, so the size label alone tells a buyer almost nothing.\n\nThis is the single highest-return few minutes you can spend per item.',
      },
      {
        title: 'Price it realistically',
        description:
          'As a starting point for Nepal: everyday tops NPR 300-1,000, dresses and trousers NPR 500-1,800, denim and jackets NPR 800-2,800, branded or vintage outerwear NPR 1,500-4,000.\n\nPrice on condition first and brand second. If something has not moved in a few weeks, it is priced above what the market thinks it is worth - adjust rather than wait.',
        link: { href: '/blogs/thrift-clothing-prices-in-nepal', label: 'Read the full price guide' },
        alternative: 'The full price guide breaks this down by category.',
      },
      {
        title: 'Open your store',
        description:
          'Create your store in the Thriftverse mobile app. You choose a username and get your own address at yourname.thriftverse.shop - a permanent link you can put in an Instagram or TikTok bio that will not vanish like a story.\n\nThere is no listing fee and no monthly fee. Thriftverse takes 5% when an item sells, which covers the eSewa transaction fee, delivery support including failed cash-on-delivery returns, and product promotion.',
        link: { href: '/start-selling', label: 'Open your free store' },
        alternative: 'Setup takes an afternoon and costs nothing.',
      },
      {
        title: 'Handle orders and shipping',
        description:
          'When an order comes in you get an email and a push notification. Pack the item, generate the NCM shipping label from the app, tape it on, and drop the parcel at your nearest NCM branch. NCM handles delivery anywhere in Nepal and the buyer gets a tracking code automatically.\n\nYou are not negotiating couriers or arranging pickups per order.',
        tip: 'Pack properly. A folded item in a sealed bag arrives looking like the photographs; a loosely wrapped one does not.',
      },
      {
        title: 'Keep listing',
        description:
          'Stores that add a few pieces a week consistently outperform stores that dump fifty items once and go quiet. Buyers come back to sellers whose stock changes, and fresh listings keep your storefront surfacing across the marketplace.',
      },
    ],
    conclusion: `The difference between selling in DMs and running a store is mostly infrastructure: a permanent link, real payment handling, and delivery you do not have to arrange yourself. Get the photographs and measurements right, price honestly, and the rest is handled. Your first sale is usually within days of your first ten listings.`,
  },

  {
    slug: 'thrift-shopping-tips-nepal',
    title: 'Thrift Shopping Tips for Nepal: 10 Rules for Buying Smarter',
    metaTitle: 'Thrift Shopping Tips for Nepal',
    excerpt:
      'Ten practical rules for thrifting in Nepal, online or in person - how to check condition, read measurements, spot a fair price and avoid regrets.',
    category: 'Buyer Guide',
    readTime: '6 min read',
    publishedAt: 'November 4, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '🧺',
    intro: `Thrifting is part patience, part pattern recognition. The people who come home with the best finds are rarely luckier than anyone else - they just check the same few things every time. These are the rules that matter most when buying secondhand in Nepal, whether you are in a Kathmandu market or browsing online.`,
    steps: [
      {
        title: 'Know your measurements before you shop',
        description:
          'Secondhand sizing is unreliable. A "M" from a different decade or country can fit like an XS or an XL. Measure a garment you already own and love, then compare chest, length and shoulder width against the numbers on the listing, not the size label.',
        highlight: 'Measurements beat size labels every time in thrift.',
      },
      {
        title: 'Check condition in the right order',
        description:
          'Look at underarms, collars, cuffs, hems and any seam under strain first - that is where wear starts. For shoes, check the sole and heel before the upper. For bags, check straps, zips and the lining. Cosmetic flaws are fine if the price reflects them; structural flaws rarely are.',
      },
      {
        title: 'Read the photographs, not just the title',
        description:
          'Good sellers photograph the label, the fabric up close and every flaw. If a listing has one blurry photo and no condition note, treat that as information. Online, the seller\'s honesty is most of what you are buying.',
      },
      {
        title: 'Learn what a fair price looks like',
        description:
          'Condition matters more than brand, and prices vary by garment type. Use a price guide as a sanity check before you pay, and treat anything far above the usual range as needing an explanation.',
        link: { href: '/blogs/thrift-clothing-prices-in-nepal', label: 'See typical thrift prices in Nepal' },
      },
      {
        title: 'Prioritise what holds value',
        description:
          'Denim, outerwear, leather, wool and well-made bags last decades and are where thrifting saves the most. Thin basics and fast-fashion tees wear out quickly and are often better bought new.',
        link: { href: '/thrift/clothing', label: 'Browse preloved clothing' },
      },
      {
        title: 'Look for natural fabrics',
        description:
          'Cotton, wool, linen and silk hold up to many washes and usually feel better than synthetics of the same age. Check the care label - it tells you the fibre content and how it should be washed.',
      },
      {
        title: 'Buy for the wardrobe you have',
        description:
          'The easiest way to waste money thrifting is buying "it was cheap" pieces that go with nothing you own. Before checking out, name three outfits the item would work in. If you cannot, leave it.',
      },
      {
        title: 'Wash everything before first wear',
        description:
          'Wash or dry-clean every secondhand piece before wearing it, whatever the seller did. It removes storage smell, resets the fabric and lets you see how it behaves in a wash before you are attached to it.',
      },
      {
        title: 'Do not be afraid of small repairs',
        description:
          'A missing button, a loose hem or a small seam gap costs very little to fix at a local tailor and can turn an overlooked piece into the best thing you own. Factor the repair into the price you are willing to pay.',
      },
      {
        title: 'Shop often, and move quickly on one-offs',
        description:
          'Every thrift item is a single piece. If a listing is right on measurements, condition and price, it will not wait. Browsing regularly - rather than in one long session - is how you catch new stock before it sells.',
        link: { href: '/', label: 'Browse the latest thrift listings' },
      },
    ],
    conclusion: `None of these rules are complicated, and none require expertise. They just slow you down by thirty seconds per item, which is the difference between a wardrobe of finds and a pile of impulse buys. Check measurements, check condition, check the price, and buy the pieces that will still be in your wardrobe in five years.`,
    faqs: [
      {
        question: 'What should I check when buying thrift clothes?',
        answer:
          'Check the measurements against a garment you already own, then inspect underarms, collar, cuffs, hems and seams for wear. Read the fibre content on the care label, and look for photographs of every flaw. Wash the item before first wear.',
      },
      {
        question: 'Is it safe to buy thrift clothes online in Nepal?',
        answer:
          'Yes, if the seller shows real photographs of the actual item, discloses condition and gives measurements. On Thriftverse you can pay by eSewa or cash on delivery, and orders ship nationwide through NCM with a tracking code.',
      },
      {
        question: 'What are the best things to buy secondhand?',
        answer:
          'Denim, outerwear, leather goods, wool knitwear and well-made bags. They are built to last and are where thrifting saves the most compared with buying new.',
      },
      {
        question: 'How do I wash thrifted clothes?',
        answer:
          'Follow the care label. If there is none, wash gently in cold water, and use dry-cleaning for wool, silk or structured outerwear. Wash everything once before first wear.',
      },
    ],
  },

  {
    slug: 'buy-secondhand-shoes-in-nepal',
    title: 'How to Buy Secondhand Shoes in Nepal (and Spot Real Branded Pairs)',
    metaTitle: 'Buy Secondhand Shoes in Nepal: A Guide',
    excerpt:
      'What to check before buying preloved sneakers and boots in Nepal - sole wear, sizing, authenticity and fair prices - plus how to buy shoes online safely.',
    category: 'Buyer Guide',
    readTime: '6 min read',
    publishedAt: 'November 4, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '👟',
    intro: `Footwear is where thrifting saves the most money in Nepal, because new branded shoes carry heavy import pricing. It is also where careless buying goes wrong fastest: a pair that looks perfect in a photo can have a dead sole, wrong sizing or a fake label. Here is how to buy secondhand shoes without those mistakes.`,
    steps: [
      {
        title: 'Start with the sole, not the upper',
        description:
          'The upper can be cleaned; a worn-through sole cannot be fixed cheaply. Check that the tread pattern is still visible, that the heel is not worn down on one side, and that the midsole is not cracking or crumbling. Ask for a sole photograph if the listing does not include one.',
        highlight:
          'A branded pair with a worn sole is worth far less than the label suggests.',
      },
      {
        title: 'Check the inside',
        description:
          'Look at the insole and heel lining. Heavy indentation from a previous owner\'s foot and torn lining tell you how much wear the pair has had. A clean, intact interior usually means gentle use.',
      },
      {
        title: 'Get the size right',
        description:
          'Sizing varies between brands and between years. Treat the size on the tag as a starting point and ask the seller for the inner-sole length in centimetres. Compare it to a pair that fits you well, measured the same way.',
        tip: 'Measure your best-fitting pair from the inside heel to the tip of the insole and keep that number in your phone.',
      },
      {
        title: 'How to spot genuine branded shoes',
        description:
          'Counterfeit shoes are common in every market. Before paying a branded price, check:\n\n• Stitching - even, tight and consistent, with no glue marks around the sole edge\n• Labels and tags inside the tongue - crisp printing, correct spelling and a matching style code\n• Materials and weight - fakes often feel light and stiff\n• Logo shape and placement against official product photos\n• The price - a "new-condition" pair priced far below the usual range deserves suspicion',
      },
      {
        title: 'What do secondhand shoes cost in Nepal?',
        description:
          'As a rough guide, everyday shoes and sandals run NPR 500-1,500, sneakers NPR 1,000-3,500, and branded sneakers and boots NPR 2,500-6,000, depending on condition.',
        link: { href: '/blogs/thrift-clothing-prices-in-nepal', label: 'See the full price guide' },
      },
      {
        title: 'Clean and refresh a pair after buying',
        description:
          'Remove the insoles, wash them by hand with mild soap, and let everything air-dry away from direct sun. Wipe the upper with a damp cloth. For leather, a light conditioner extends life considerably. A thorough clean also removes any storage smell.',
      },
      {
        title: 'Buying shoes online safely',
        description:
          'Choose sellers who photograph the actual pair from several angles, show the soles and state the size and condition. On Thriftverse you can browse secondhand shoes from independent sellers across Nepal, pay by eSewa or cash on delivery, and receive your order through NCM with a tracking code.',
        link: { href: '/thrift/shoes', label: 'Browse secondhand shoes' },
      },
    ],
    conclusion: `Secondhand shoes are one of the best buys in thrift when you check the sole, confirm the size in centimetres and verify authenticity before paying a branded price. Take those three steps and a good pair will give you years of wear for a fraction of retail.`,
    faqs: [
      {
        question: 'Is it okay to buy secondhand shoes?',
        answer:
          'Yes. Shoes in good condition with an intact sole are perfectly sound to buy used. Clean the insoles and interior thoroughly before wearing.',
      },
      {
        question: 'How do I check if secondhand sneakers are real?',
        answer:
          'Compare stitching quality, inner labels and style code, materials and logo shape against official product photos, and be wary of a pair priced far below the usual range for that model.',
      },
      {
        question: 'Where can I buy secondhand branded shoes in Nepal?',
        answer:
          'Thriftverse lists preloved sneakers and boots from independent sellers nationwide, each with size, condition notes and photographs of the actual pair. Payment is by eSewa or cash on delivery, with NCM delivery across Nepal.',
      },
      {
        question: 'How much do secondhand shoes cost in Nepal?',
        answer:
          'Roughly NPR 500-1,500 for everyday shoes and sandals, NPR 1,000-3,500 for sneakers, and NPR 2,500-6,000 for branded sneakers and boots, depending on condition.',
      },
    ],
  },

  {
    slug: 'vintage-clothes-in-nepal',
    title: 'Vintage Clothes in Nepal: How to Find, Spot and Style Them',
    metaTitle: 'Vintage Clothes in Nepal: A Buyer Guide',
    excerpt:
      'What counts as vintage, where to find it in Nepal, how to tell it from simply old, and how to care for it once it is yours.',
    category: 'Buyer Guide',
    readTime: '6 min read',
    publishedAt: 'November 4, 2026',
    author: 'Thriftverse Team',
    coverEmoji: '🧥',
    intro: `Vintage is the part of thrifting people get most excited about and understand least. A twenty-year-old tee and a genuine 1970s jacket are not the same thing, and paying vintage prices for ordinary used clothing is the most common mistake buyers make. This guide covers what vintage really means and how to shop for it in Nepal.`,
    steps: [
      {
        title: 'What counts as vintage?',
        description:
          'The usual convention is that "vintage" means at least 20 years old, and genuinely representative of its era. Anything older than about 100 years is antique. A piece that is merely secondhand or "old" is not automatically vintage - it also has to carry the style, construction or label of its period.',
      },
      {
        title: 'How to tell vintage from simply old',
        description:
          'Check these clues:\n\n• Labels - older tags use different fonts, layouts and often state the country of manufacture prominently\n• Zips - metal zips, especially branded ones, point to older garments\n• Construction - single-needle stitching, generous seam allowances and hand-finished details\n• Fabric - heavier natural fibres, or older synthetics with a distinct feel\n• Sizing - older sizes run noticeably smaller than modern labels',
        highlight:
          'Condition and construction matter as much as age. A well-kept 1990s jacket often beats a tired 1970s one.',
      },
      {
        title: 'Where to find vintage clothes in Nepal',
        description:
          'Vintage turns up in secondhand markets, among imported bales and from private sellers clearing wardrobes. Because the pieces are scattered, browsing a marketplace that gathers many independent sellers is the most efficient way to see a lot of stock at once.',
        link: { href: '/thrift/clothing', label: 'Browse preloved clothing from sellers across Nepal' },
      },
      {
        title: 'Which vintage pieces are best to buy',
        description:
          'Denim jackets, leather and suede outerwear, wool coats and knitwear, and good-quality shirts are the pieces that have aged best. They are built to last and tend to fit modern wardrobes easily.',
      },
      {
        title: 'Check measurements before you buy',
        description:
          'Vintage sizing differs sharply from modern sizing, so ignore the label. Use garment measurements and compare them to something you own. Ask the seller for shoulder width, chest and length if they are not listed.',
      },
      {
        title: 'How to care for vintage clothing',
        description:
          'Wash gently, by hand where possible, in cold water with a mild detergent. Avoid tumble-drying; dry flat or hang away from direct sun. Store on padded hangers and use dry-cleaning for delicate or structured pieces. Test any cleaning method on a hidden seam first.',
      },
      {
        title: 'How much should vintage cost in Nepal?',
        description:
          'Branded or genuinely vintage outerwear typically runs NPR 1,500-4,000 and sometimes above, depending on rarity and condition. Price on condition and scarcity, not on the word "vintage" in the listing.',
        link: { href: '/blogs/thrift-clothing-prices-in-nepal', label: 'See the full thrift price guide' },
      },
    ],
    conclusion: `Real vintage rewards patience and a trained eye: check the label, the zip, the stitching and the measurements, and be honest about condition. Do that and you will end up with pieces that are better made than almost anything on the high street, at a fraction of the price.`,
    faqs: [
      {
        question: 'What is the difference between vintage and secondhand?',
        answer:
          'Secondhand means any previously owned item. Vintage means at least about 20 years old and representative of its era. All vintage is secondhand, but most secondhand clothing is not vintage.',
      },
      {
        question: 'Can I buy vintage clothes online in Nepal?',
        answer:
          'Yes. Independent sellers on Thriftverse list preloved and vintage pieces with real photographs and condition notes. You can pay by eSewa or cash on delivery and receive your order through NCM.',
      },
      {
        question: 'How do I know if a vintage item is authentic?',
        answer:
          'Check the label design, zip type, stitching and fabric against the period the seller claims. Be cautious when the price or description relies on the word "vintage" without any detail about age or construction.',
      },
      {
        question: 'How do I wash vintage clothes?',
        answer:
          'Hand-wash in cold water with mild detergent, dry flat or on a padded hanger away from sun, and dry-clean delicate or structured pieces. Test a hidden seam first.',
      },
    ],
  },
];

export function getBlogBySlug(slug: string): Blog | undefined {
  return blogs.find((b) => b.slug === slug);
}
