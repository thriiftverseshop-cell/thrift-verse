# Thriftverse 1.1

Thriftverse is a marketplace for buying and selling second-hand fashion. This repository contains the mobile app (Expo / React Native), the web storefront (Next.js), the email templates, and the Supabase database migrations.

## Tech stack

| Area | Technology |
|---|---|
| Mobile app | Expo, React Native, Expo Router, NativeWind, Redux Toolkit |
| Web | Next.js, React, Tailwind CSS |
| Backend | Supabase (Postgres, Auth, Storage, Edge Functions) |
| Media | AWS S3 + CloudFront |
| Email | React Email + Resend |
| Payments | Fonepay, eSewa |
| Delivery | Nepal Can Move (NCM) API |
| Monitoring | Sentry, PostHog, Google Analytics |

## Repository structure

```
app/               Mobile app screens and routes (Expo Router)
components/        Shared React Native UI components
hooks/             Custom React hooks
lib/               Shared logic, API helpers, types and validations
contexts/          React context providers
store/             Redux store
constants/         App constants
web/               Next.js web app
email-templates/   React Email templates
supabase/          Database migrations and Edge Functions
scripts/           Maintenance scripts (token generation, migrations)
docs/              Additional documentation
```

## Requirements

- Node.js 24 and npm
- Git
- For iOS builds: macOS with Xcode and CocoaPods
- For Android builds: Android Studio with an Android SDK and emulator
- [EAS CLI](https://docs.expo.dev/eas/) (`npm install -g eas-cli`) for cloud builds
- Access to the Thriftverse Supabase project

## Setup

### 1. Clone and install

```bash
git clone git@github.com:Tengoku18/thirft-verse.git
cd thirft-verse
npm install
```

### 2. Configure environment variables

Environment files are not committed. Ask a maintainer for the values and create them locally.

**Mobile app (`.env` in the project root):**

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_KEY` | Supabase anon (public) key |
| `EXPO_PUBLIC_WEB_URL` | Base URL of the web app |
| `EXPO_PUBLIC_CLOUDFRONT_DOMAIN` | CloudFront domain for product images |
| `EXPO_PUBLIC_NCM_API_BASE_URL` | NCM delivery API base URL |
| `EXPO_PUBLIC_NCM_API_TOKEN` | NCM delivery API token |
| `EXPO_PUBLIC_POSTHOG_API_KEY` | PostHog project key |
| `EXPO_PUBLIC_POSTHOG_HOST` | PostHog host |
| `EXPO_PUBLIC_SUPPORT_EMAIL` | Support email shown in the app |
| `EXPO_PUBLIC_SUPPORT_PHONE` | Support phone shown in the app |
| `EXPO_PUBLIC_ADMIN_EMAILS` | Comma-separated admin emails |
| `EXPO_PUBLIC_FF_REELS` | Feature flag: reels |
| `EXPO_PUBLIC_FF_FOUNDER_CIRCLE` | Feature flag: Founder Circle |
| `EXPO_PUBLIC_FF_REFERRAL_CODE` | Feature flag: referral codes |

**Web app (`web/.env.local`):**

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_DOMAINNAME` | Site URLs |
| `NEXT_PUBLIC_APP_ENV` | Environment name |
| `FONEPAY_GATEWAY_URL`, `FONEPAY_MERCHANT_CODE`, `FONEPAY_SECRET_KEY` | Fonepay payments |
| `ESEWA_GATEWAY_URL`, `ESEWA_MERCHANT_CODE`, `ESEWA_SECRET_KEY` | eSewa payments |
| `ESEWA_INTENT_BASE_URL`, `ESEWA_INTENT_ACCESS_KEY`, `ESEWA_INTENT_PRODUCT_CODE` | eSewa intent payments |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Transactional email |
| `NCM_WEBHOOK_SECRET` | Verifies NCM delivery webhooks |
| `CRON_SECRET`, `REVALIDATE_SECRET` | Protect cron and cache-revalidation routes |
| `GOOGLE_API_KEY` | Google Generative AI (Thrift Buddy) |
| `NEXT_PUBLIC_ENABLE_THRIFT_BUDDY` | Feature flag: Thrift Buddy |
| `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Google Analytics and Search Console |
| `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | Sentry error tracking and source map upload |

**Supabase Edge Function `get-upload-url`** (set as Supabase secrets): `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET`.

### 3. Set up the database

Migrations live in `supabase/migrations/` and are numbered (`002_…` to `055_…`). Apply them in numeric order to a fresh Supabase project. To promote migrations from dev to production, use:

```bash
npm run migrate-to-prod
```

This runs `scripts/migrate-to-prod-v2.sh`, which applies pending files from `supabase/migrations/` and the admin repo, and records what has run in `public._migration_history`. See [supabase/README.md](supabase/README.md) for details.

## Running the app

### Mobile app

The app uses a custom development client, so build it once per platform:

```bash
npm run ios        # build and run on the iOS simulator
npm run android    # build and run on an Android emulator
```

After that, start the dev server:

```bash
npm start
```

To try the app in Expo Go instead (some native features won't work), run `npm run start:go`.

### Web app

```bash
cd web
npm install
npm run dev
```

The site runs at http://localhost:3000.

### Email templates

```bash
cd email-templates
npm install
npm run dev        # preview templates in the browser
npm run export     # export templates to HTML
```

## Testing and linting

```bash
npm test               # run Jest tests
npm run test:coverage  # run tests with a coverage report
npm run lint           # lint the mobile app
cd web && npm run lint # lint the web app
```

## Building and releasing

Builds are made with EAS. Profiles are defined in `eas.json`:

| Profile | Use |
|---|---|
| `development` | Development client for local testing |
| `preview` | Internal test builds (Android APK) |
| `staging` | Store build pointed at the staging environment |
| `production` | Store release |

```bash
eas build --profile production --platform all
eas submit --profile production --platform all
```

## Further documentation

- [UI_COMPONENTS_REFERENCE.md](UI_COMPONENTS_REFERENCE.md): UI component reference
- [COMPONENT_DEVELOPMENT_WORKFLOW.md](COMPONENT_DEVELOPMENT_WORKFLOW.md): how to build new components
- [ATOMIC_STRUCTURE_PROMPT.md](ATOMIC_STRUCTURE_PROMPT.md): component folder structure
- [BUTTON_COMPONENT_GUIDE.md](BUTTON_COMPONENT_GUIDE.md), [LINK_COMPONENT_GUIDE.md](LINK_COMPONENT_GUIDE.md): component guides
- [supabase/README.md](supabase/README.md): database setup
- [email-templates/README.md](email-templates/README.md): email templates
- [docs/](docs/): other documentation
