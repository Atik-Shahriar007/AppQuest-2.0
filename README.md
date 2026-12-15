<p align="center">
  <img src="assets/nutriscan-logo.png" alt="NutriScan" width="150">
</p>

<h1 align="center">NutriScan</h1>

<p align="center"><strong>Know what is in the pack before you buy it.</strong><br>
Scan packaged products, understand their labels, and compare food scores and ingredients in one place.</p>

<p align="center">
  <a href="https://nutriscan-web-kglw.onrender.com/"><strong>Open the live demo</strong></a>
</p>

<p align="center">
  <img alt="Expo 57" src="https://img.shields.io/badge/Expo-57-000020?logo=expo&logoColor=white">
  <img alt="React Native 0.86" src="https://img.shields.io/badge/React_Native-0.86-20232A?logo=react&logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white">
  <img alt="Banglalink AppLink AppQuest 2.0" src="https://img.shields.io/badge/Banglalink-AppLink%20AppQuest%202.0-EA1D25">
</p>

NutriScan is a barcode-led product information app built for shoppers in Bangladesh. The current catalog contains 140 products: 82 packaged foods, 51 personal-care products, and 7 home-care products. Food records include a component-based Nutrition Quality & Safety Score (NQSS); personal-care and home-care records provide ingredient and product information instead of an overall NQSS grade.

The project was developed by team **IUT_404** for the **Banglalink AppLink AppQuest 2.0** competition. The source of truth for the current application is [`app/`](app/); [`prototype/`](prototype/) is an earlier prototype.

## Live demo

**[nutriscan-web-kglw.onrender.com](https://nutriscan-web-kglw.onrender.com/)**

The public web demo can be browsed as a guest. Creating an account is optional for product browsing, but Nouri requires a signed-in user. The repository’s [Render blueprint](render.yaml) defines a static web app and a separate Node.js API service.

## Screenshots

The nine mobile screenshots are arranged in the numbered order supplied.

<table width="100%">
  <tr>
    <td align="center" valign="top"><strong>1. Home and food discovery</strong><br><a href="docs/screenshots/01-home-food-discovery.png"><img src="docs/screenshots/01-home-food-discovery.png" width="190" alt="Home and food discovery screen"></a></td>
    <td align="center" valign="top"><strong>2. Food products catalog</strong><br><a href="docs/screenshots/02-food-products-catalog.png"><img src="docs/screenshots/02-food-products-catalog.png" width="190" alt="Food products catalog screen"></a></td>
    <td align="center" valign="top"><strong>3. Food product score and nutrition breakdown</strong><br><a href="docs/screenshots/03-food-product-score-nutrition-breakdown.png"><img src="docs/screenshots/03-food-product-score-nutrition-breakdown.png" width="190" alt="Food product score and nutrition breakdown screen"></a></td>
  </tr>
  <tr>
    <td align="center" valign="top"><strong>4. Personal-care catalog</strong><br><a href="docs/screenshots/04-personal-care-catalog.png"><img src="docs/screenshots/04-personal-care-catalog.png" width="190" alt="Personal-care catalog screen"></a></td>
    <td align="center" valign="top"><strong>5. Personalized AI health assistance</strong><br><a href="docs/screenshots/05-personalized-ai-health-assistance.png"><img src="docs/screenshots/05-personalized-ai-health-assistance.png" width="190" alt="Personalized AI health assistance screen"></a></td>
    <td align="center" valign="top"><strong>6. Profile</strong><br><a href="docs/screenshots/06-profile.png"><img src="docs/screenshots/06-profile.png" width="190" alt="Profile screen"></a></td>
  </tr>
  <tr>
    <td align="center" valign="top"><strong>7. Advanced food comparison</strong><br><a href="docs/screenshots/07-advanced-food-comparison.png"><img src="docs/screenshots/07-advanced-food-comparison.png" width="190" alt="Advanced food comparison screen"></a></td>
    <td align="center" valign="top"><strong>8. Barcode scanner</strong><br><a href="docs/screenshots/08-barcode-scanner.png"><img src="docs/screenshots/08-barcode-scanner.png" width="190" alt="Barcode scanner screen"></a></td>
    <td align="center" valign="top"><strong>9. Daily nutrition facts</strong><br><a href="docs/screenshots/09-daily-nutrition-facts.png"><img src="docs/screenshots/09-daily-nutrition-facts.png" width="190" alt="Daily nutrition facts screen"></a></td>
  </tr>
</table>

## The problem NutriScan addresses

Packaged-food labels can be hard to compare at the point of purchase. Shoppers may need to interpret sugar, sodium, fats, ingredients, and additives across several packages, while locally relevant product information and clearer alternatives are not always easy to find.

NutriScan brings product records, label details, a consistent food-score breakdown, and category-specific ingredient information into a single shopping flow for products sold in Bangladesh.

## What the app does

| Area | Implemented capabilities |
| --- | --- |
| Product discovery | Search and browse the bundled catalog by Food, Personal care, and Home care. Product pages show available package, ingredient, nutrition, allergen, and source-status information. |
| Barcode lookup | Scan supported EAN-13, EAN-8, UPC-A, UPC-E, and Code 128 barcodes with the camera, or enter a code manually. The app looks up the local NutriScan catalog and approved community additions. It does not query an external global barcode database. |
| Food nutrition | View NQSS, a nutrient-component breakdown, label values, estimated values, ingredient findings, and per-100 g/ml or serving context where available. Estimated values are marked. |
| Comparisons and alternatives | Compare foods and surface higher-scoring products from the same food group. The available comparison and alternative set can be narrowed by saved preferences and product labels. |
| Personal care and home care | Review product details, label ingredients, allergen records, and explanatory sections such as warnings or use information when present. These products do not receive a food NQSS grade. |
| Nouri assistant | Ask about products, nutrients, additives, alternatives, and comparisons. The server-side assistant uses catalog tools and can use saved profile preferences when available. Nouri requires sign-in; it does not calculate or alter NQSS. |
| Profile and preferences | Save nutrition goals, health conditions, food allergies, and personal-care preferences. Product pages can explain which recorded ingredients match a care profile. |
| Child Safe and Halal filters | Filter discovery and eligible recommendations using the product’s stored child-suitability and halal labels. These are label-based filters, not independent safety or certification assessments. |
| Community catalog | Signed-in users can submit product records for review. A team reviewer must approve a contribution before it joins the shared catalog. |
| Verified recall alerts | The backend supports source-linked recalls with a second-person team approval, then in-app and Expo push notifications for affected users. Optional SMS is limited to users who opted in and have a linked Banglalink number. External delivery depends on configured services. |
| Premium access | The server includes trial, subscription, and limited-use pass entitlements for premium features. Payment status is tied to verified AppLink charging or subscription notifications; live availability depends on AppLink provisioning. |

### Important scope notes

Child Safe Mode filters catalog views and eligible alternatives using labels stored on products. It does not calculate child suitability from NQSS, and scanning or opening a direct product link is not a hard safety block. The mode does not replace a caregiver’s review of the package or professional guidance.

Product records are based on available label and team-entered information. A barcode or package image cannot verify laboratory composition, contamination, halal status, or suitability for an individual’s medical needs.

## NQSS methodology

NQSS is a deterministic, versioned score for packaged **food** products. The current engine is NQSS v1.1. It uses declared and, where available, estimated product data per 100 g for solids and per 100 ml for liquids. Product pages expose the component breakdown and mark estimates.

| Component | Maximum points | Direction |
| --- | ---: | --- |
| Free/added sugar | 20 | Lower is better |
| Sodium | 15 | Lower is better |
| Saturated fat | 15 | Lower is better |
| Trans fat | 10 | Lower is better |
| Energy density | 5 | Lower is better, with category rules |
| Dietary fibre | 15 | Higher is better |
| Protein | 10 | Higher is better, interpreted in context |
| Whole-food components | 10 | More supported whole-food content is better |
| **Nutrient and food subscores** | **100** | |
| Ingredient Quality | 0–10 input | Applied as a bounded 0.8–1.0 multiplier; not added to the 100-point total |

In the implemented pipeline, available component points are normalized to the 100-point nutrient score. The Ingredient Quality factor can reduce that result by up to 20%, and the engine applies score ceilings for specified limiting-nutrient and sweetened-drink cases. The engine is pure TypeScript and versioned; the Nouri language model does not produce the score.

| Score band | Display label |
| --- | --- |
| 80–100 | Excellent |
| 60–79.9 | Good |
| 40–59.9 | Moderate |
| 0–39.9 | Low |

The point weights and display bands are NutriScan’s preliminary design choices. They have not been clinically or population validated. NQSS is a nutritional-profile indicator, not a diagnosis, medical recommendation, food-safety or halal certification, or guarantee of safety. Read the [full NQSS methodology](NutriScan-Product-Database/benchmark/food-scoring-methodology.md) alongside the [implemented scoring engine](app/shared/nqss/engine.ts).

Personal-care and home-care products are deliberately excluded from NQSS. Their product pages present recorded ingredients and relevant product information without assigning an overall food score.

## Application architecture

If your viewer does not render Mermaid, [open the architecture diagram image](docs/nutriscan-architecture.png).

```mermaid
flowchart LR
    Shopper[Shopper]

    subgraph Client[Expo application: iOS, Android, and web]
        UI[Expo Router screens]
        Camera[Expo Camera or manual barcode entry]
        Snapshot[Bundled product catalog snapshot]
        Shared[Shared catalog and NQSS TypeScript]
        UI --> Camera
        UI --> Snapshot
        Snapshot --> Shared
    end

    subgraph Services[Configured services]
        API[Node.js API: Express and tRPC]
        Auth[Supabase Auth]
        DB[(Supabase PostgreSQL via Drizzle)]
        AI[OpenRouter chat and vision models]
        AppLink[Banglalink AppLink endpoints]
    end

    subgraph Hosting[Repository deployment configuration]
        Web[Render static web service]
        Server[Render Node API service]
    end

    Shopper --> UI
    UI -->|tRPC requests| API
    UI -->|Sign-in and session| Auth
    API -->|Verify access tokens| Auth
    API --> DB
    API -->|Nouri and label-processing requests| AI
    API -.->|When provisioned| AppLink
    AppLink -.->|Configured callbacks| API
    Web -.->|Serves web build| UI
    Server -.->|Runs API| API
```

The product catalog is built from the repository’s product database into a versioned JSON snapshot bundled with the app. The API can add approved community products. Supabase Auth handles account sessions; the API verifies user tokens and uses PostgreSQL for account-linked records such as profiles, history, favorites, Nouri conversations, contributions, and entitlements. AI and AppLink calls are server-side integrations configured through environment variables.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Expo 57, React Native 0.86, React 19, Expo Router, TypeScript, and React Native Web |
| Client state and API | TanStack Query and tRPC client |
| Backend | Node.js, Express 4, tRPC 11, and TypeScript |
| Database | PostgreSQL with Drizzle ORM; Supabase is used for the hosted database and authentication |
| Product catalog | Generated JSON snapshot in `app/shared/catalog/`; source records in `NutriScan-Product-Database/` |
| Authentication | Supabase Auth; server-side access-token verification through Supabase JWKS |
| AI | Server-side Nouri tool loop and label/OCR code through OpenRouter-compatible chat and vision models |
| Barcode scanning | Expo Camera with manual barcode entry fallback |
| External services | Configurable Banglalink AppLink clients and callbacks; Expo Push API for push notifications |
| Deployment | Render static site and Node API in [`render.yaml`](render.yaml); Docker/Caddy deployment files are also in `app/deploy/` |

The AppLink client code covers configurable SMS, OTP, subscription, and CaaS flows, with callback handlers in the API. USSD-related code is present, but the provisioning notes say USSD is not enabled. Source code does not establish that every endpoint is currently provisioned in production; see [`app/deploy/APPLINK-PROVISIONING.md`](app/deploy/APPLINK-PROVISIONING.md).

## Repository layout

```text
.
├── README.md
├── assets/                         # Existing NutriScan brand assets
├── docs/screenshots/               # Genuine screenshots from the live demo
├── NutriScan-Product-Database/
│   └── benchmark/                  # NQSS methodology and benchmarks
├── app/
│   ├── app/                        # Expo Router screens
│   ├── components/                 # Shared interface and Nouri components
│   ├── lib/                        # Client state, auth, API, and catalog access
│   ├── server/                     # Express/tRPC API, AI, AppLink, database, jobs
│   ├── shared/                     # Catalog schema, snapshot, and NQSS engine
│   ├── data/                       # Overrides and validation report
│   ├── scripts/                    # Catalog ingestion and build utilities
│   ├── tests/                      # Scoring and application tests
│   └── deploy/                     # Docker, Caddy, and AppLink deployment notes
├── render.yaml                     # Render web and API services
└── prototype/                      # Earlier prototype; not the current app
```

## Run locally

### Prerequisites

- Node.js 22 and Corepack
- pnpm 9.12.0 (the version pinned in `app/package.json`)
- Docker, for a local PostgreSQL instance
- Supabase project values for account authentication
- An OpenRouter API key for Nouri and AI-backed server features

AppLink credentials and endpoint URLs are optional for local development. They are required only to test the corresponding AppLink flows against an authorized environment.

### Install and configure

```bash
git clone https://github.com/Atik-Shahriar007/AppQuest-2.0.git
cd AppQuest-2.0/app
corepack enable
pnpm install
cp .env.example .env
```

Start a local PostgreSQL database matching the default `DATABASE_URL` in `.env.example`:

```bash
docker run -d --name nutriscan-pg \
  -e POSTGRES_PASSWORD=nutriscan \
  -e POSTGRES_DB=nutriscan \
  -p 127.0.0.1:54329:5432 \
  postgres:16-alpine
```

Set the values needed for the features you want to run. `DATABASE_URL` is required by the API. Set `SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for authentication. Set `OPENROUTER_API_KEY` for Nouri and AI-backed features. The example file lists the supported variables; never commit `.env` or production secrets. `DEV_JWT_SECRET` is for local development only and must not be set in production.

Run the database migrations, then start the API and Expo web client:

```bash
pnpm db:migrate
pnpm dev
```

The development API listens on port `3000`; Expo web runs on port `8119`. The catalog snapshot is already included. If you edit the source product database and need to regenerate it, run `pnpm ingest` from `app/`.

### Useful commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start API and Expo web development processes |
| `pnpm check` | Run TypeScript checks |
| `pnpm lint` | Run Expo lint |
| `pnpm test` | Run the Vitest suite |
| `pnpm db:migrate` | Apply PostgreSQL migrations |
| `pnpm ingest` | Rebuild the catalog snapshot from the product database |
| `pnpm build:web` | Export the static web app to `app/dist/` |
| `pnpm build:server` | Build the production server and migration bundles |

For the full deployment guide, see [`app/deploy/README.md`](app/deploy/README.md).

## Business model and AppLink

The backend contains a free tier, a trial, a BDT 30 monthly subscription and a BDT 10 one-time 24-hour Premium pass for advanced comparisons and Nouri chat. Subscription access uses OTP verification and confirmed subscriber status. The pass needs a full AppLink charging notification. SMS recall alerts require separate consent and an active subscription. See the [setup and SIM test guide](app/deploy/APPLINK-PROVISIONING.md).

AppLink settings are environment-driven. Production use depends on the team’s provisioned APIs, credentials, registered callback URLs, and network configuration. The repository’s deployment notes describe the required setup; this README does not claim that every AppLink or paid flow is active in the public demo.

## Team and competition

| | |
| --- | --- |
| Project | NutriScan |
| Competition | Banglalink AppLink AppQuest 2.0 |
| Team | IUT_404 |
| Institution | Islamic University of Technology (IUT) |
| Members | Atik Shahriar · Amir Al Razin |

## License

This repository does not currently include a `LICENSE` file. Licensing has not been specified.
