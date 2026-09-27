// Store Profile (store accounts in Seller view) — pure identity. StoreProfile
// composes, top to bottom:
//   StoreIdentity (bell + gear, StoreCover, name + Founder, @handle, bio,
//     Products · Followers · Following, Edit profile + Share store)
//   → StoreMoneyTiles (Earnings → Withdraw · This week → Performance)
//   → "View as buyers see it" (/store/[id]) → the My Shop footnote
// Products and reels live in components/store-shop, not here.
export * from "./StoreCover";
export * from "./StoreIdentity";
export * from "./StoreMoneyTiles";
export * from "./StoreProfile";
