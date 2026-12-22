-- =====================================================
-- 086 — Blog posts: no more "5%" seller fee
-- =====================================================
-- Since 085 the fee depends on the seller (store / influencer / closet, set in
-- admin Settings → Payments), so the journal can't promise "5%" or "you keep
-- 95%" any more. Three posts said it:
--   payment-and-pricing                          — rewritten around "a small fee"
--   thrift-shopping-in-butwal                    — one sentence
--   how-to-sell-preloved-clothes-online-in-nepal — one sentence
--
-- Each UPDATE only touches a post that still has the old wording, so a post
-- an admin has since edited is left alone, and running this twice changes
-- nothing. 079 itself now seeds the new wording for a fresh database.
--
-- Needs 078/079 (the blogs table). Run on dev AND production. NOT applied —
-- the user applies it.
-- =====================================================

UPDATE public.blogs
SET excerpt = $b$No subscriptions, no monthly fees. Thriftverse takes a small fee only after you make a sale - here is how it works and where every rupee goes.$b$,
    intro = replace(intro, $b$And even then, we want you to know exactly where that 5% goes - because you deserve to.$b$, $b$And even then, we want you to know exactly what that fee is and where it goes - because you deserve to.$b$),
    steps = $j$[{"title":"Zero Fees to Get Started","description":"Creating your store on Thriftverse is completely free. Listing your products is free. Having a storefront link you can share with your customers is free. There are no trial periods, no credit card required, and no hidden costs just to be on the platform.\n\nYou can list as many products as you want and run your store for as long as you want - without paying a single rupee until you make your first sale.","highlight":"You only pay Thriftverse when a customer successfully places and pays for an order."},{"title":"A Small Fee - Only After You Earn","description":"When a buyer completes a purchase from your store, Thriftverse keeps a small fee from the item price. Delivery is never part of it. That's it. No other charges.\n\nThe rate depends on how you sell: stores, influencers and personal closets each have their own rate. Every order in the app shows the fee and its rate, so you always know what you received and why.\n\nThis fee isn't profit we pocket - it's divided across real services that are actively working for you every day. Here's exactly how it's used.","tip":"Your rate is fixed when the order is placed. If rates change later, the orders you already have keep the rate they were placed at."},{"title":"Part of It Goes to eSewa - Not to Us","description":"Every order on Thriftverse is processed securely through eSewa, Nepal's most trusted digital payment gateway. eSewa charges a 2% transaction fee on every payment they process - this is their standard rate, not something Thriftverse marks up or profits from.\n\nWe simply pass it through transparently. Your buyers get a secure, familiar checkout experience, and you get the confidence that every payment is protected.","highlight":"The eSewa part goes entirely to eSewa. Thriftverse receives nothing from it."},{"title":"We Cover Shipping - Including Failed COD Deliveries","description":"Shipping in Nepal is unpredictable. Sometimes a buyer places a Cash on Delivery order and isn't available to receive it. The package gets returned. That return journey costs money - and we believe that's not your burden to carry.\n\nThriftverse absorbs the return shipping cost on failed COD deliveries. You packed the order, you did your part - you shouldn't be penalised because a customer wasn't home.","tip":"This coverage applies to genuine failed deliveries. Our team reviews return cases to keep things fair for everyone.","highlight":"If a COD order is returned because the customer didn't receive it, Thriftverse covers the return shipping fee - not you."},{"title":"Free Ad Promotion on Your Products","description":"A small portion of the fee goes towards running ads and promotional campaigns for Thriftverse products. This means your listings get exposure on external platforms and search engines, reaching buyers who wouldn't have found you otherwise.\n\nYou're not paying for ads separately. You're not managing campaigns or setting budgets. It's built into the platform - and it works in the background to bring more buyers to your store.","tip":"Products with good photos and complete descriptions tend to perform better in our ad campaigns."},{"title":"What You Actually Keep","description":"Let's make this real. Every order in the app shows three lines: the item price, the Thriftverse fee with its rate, and what you receive.\n\nFor example, on a Rs. 1,000 sale:\n\n• At a 5% fee you receive Rs. 950\n• At a 10% fee you receive Rs. 900\n\nYou listed for free. You got promoted for free. Your COD risk was covered for free. And you see the fee on every order before you are paid.","highlight":"The fee is shown on every order. No subscriptions. No surprises."}]$j$::jsonb,
    conclusion = replace(conclusion, $b$Every rupee of that 5% is doing something real$b$, $b$Every rupee of that fee is doing something real$b$),
    content_updated_at = now()
WHERE slug = 'payment-and-pricing'
  AND steps::text LIKE '%Just 5\% Commission%';

UPDATE public.blogs
SET steps = replace(steps::text, $b$and a 5% commission only when something sells.$b$, $b$and a small fee only when something sells.$b$)::jsonb,
    content_updated_at = now()
WHERE slug = 'thrift-shopping-in-butwal'
  AND steps::text LIKE $b$%and a 5\% commission only when something sells.%$b$;

UPDATE public.blogs
SET steps = replace(steps::text, $b$Thriftverse takes 5% when an item sells, which covers$b$, $b$Thriftverse takes a small fee when an item sells, which covers$b$)::jsonb,
    content_updated_at = now()
WHERE slug = 'how-to-sell-preloved-clothes-online-in-nepal'
  AND steps::text LIKE $b$%Thriftverse takes 5\% when an item sells, which covers%$b$;
