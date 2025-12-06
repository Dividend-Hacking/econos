# ECONOS

**A macro-economic simulation engine for exploring monetary policy, fiscal decisions, and market dynamics.**

Econos simulates an economy with hundreds of participants, a government, central bank, commercial banking system, and production chains. Watch as economic actors work, earn, save, consume, pay taxes, take loans, and interact through markets - all running in real-time with a glassmorphism + Bloomberg terminal aesthetic.

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone/navigate to the project
cd econos

# Install dependencies
npm install

# Start the development server
npm run dev
```

### Running
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Using the Simulation

### Landing Page
Click **"Start Simulation"** to enter the main dashboard.

### Dashboard Layout

The simulation dashboard has several panels:

| Panel | Location | Purpose |
|-------|----------|---------|
| **Ticker** | Top | Scrolling bar showing key metrics (population, money supply, employment, treasury, etc.) |
| **Metrics Panel** | Center | Grid of stats cards organized by category with sparkline trends |
| **Event Log** | Right side | Real-time stream of simulation events (births, deaths, transactions, loans, taxes, etc.) |
| **Entity Sidebar** | Left side | Grouped counts of all entities (Participants, Government, Banks, Assets, Resources) |
| **Control Panel** | Bottom | Playback controls |

### Controls

| Button | Action |
|--------|--------|
| **Play** | Start the simulation |
| **Pause** | Pause the simulation |
| **Step** | Advance exactly 1 tick |
| **Speed** | Adjust simulation speed (0.1x to 10x) |
| **Reset** | Reset to initial state |

---

## What's Happening Under the Hood

### Tick-Based Simulation
- **1 tick = 1 simulated day**
- At 1x speed: 1 tick per second (real-time)
- At 10x speed: 10 ticks per second

### Systems (Run Each Tick)

Nine systems execute in priority order every tick:

| # | System | What It Does |
|---|--------|--------------|
| 1 | **PopulationSystem** | Ages participants, processes births and deaths |
| 2 | **LaborSystem** | Matches unemployed workers to jobs, pays wages |
| 3 | **ProductionSystem** | Assets extract minerals, grow crops, manufacture goods |
| 4 | **MarketSystem** | Adjusts prices based on supply/demand signals |
| 5 | **ConsumptionSystem** | Participants eat food and consume comfort goods |
| 6 | **BankingSystem** | Processes deposits, pays interest, issues loans, collects repayments |
| 7 | **MonetarySystem** | Central bank adjusts interest rates, activates QE/QT |
| 8 | **FiscalSystem** | Collects taxes (income, wealth), distributes stimulus |
| 9 | **DecaySystem** | Assets deteriorate over time, destroyed when health reaches 0 |

---

## Economic Mechanics

### Money Flow

```
Central Bank
     |
     v (reserves)
Commercial Banks <---- Deposits (participants save excess cash)
     |
     v (loans create money)
Participants -----> Work -----> Wages -----> Consume/Save
     |
     v (taxes)
Government -----> Stimulus -----> Back to participants
```

### Money Creation & Destruction
- **Created**: Central bank printing (QE), bank lending (fractional reserve)
- **Destroyed**: Central bank (QT), loan repayment

### Production Chain

```
Mining Assets --> Mineral Resources (Iron, Copper, Coal, Oil, Gold)
                        |
                        v
Farming Assets --> Grown Resources (Wheat, Vegetables, Meat, Lumber, Cotton)
                        |
                        v
Industrial Assets --> Refined Resources (Steel, Copper Wire, Fuel, Textiles)
                        |
                        v
                Manufactured Resources (Machinery, Clothing, Electronics, Vehicles)
```

### Banking System
- **Fractional Reserve**: Banks keep 10% of deposits as reserves
- **Loan Creation**: When banks lend, new money enters the economy
- **Loan Repayment**: When loans are repaid, money is destroyed
- **Interest**: Banks pay interest on deposits, charge interest on loans

### Participant Lifecycle
1. Born with random age (18-65), skills, and initial wealth
2. Find employment -> earn wages
3. Consume food (survival) and comfort goods (satisfaction)
4. Pay income tax and wealth tax
5. Save excess money in bank -> earn interest
6. Take loans when cash is low
7. Age and eventually die (natural causes or starvation)

---

## Configuration

The default configuration is in `src/lib/config/presets/base.ts`.

### Key Parameters

| Category | Parameter | Default |
|----------|-----------|---------|
| **Population** | Initial count | 500 |
| | Birth rate | 0.03 per 1000/tick |
| | Death rate | 0.02 per 1000/tick |
| **Government** | Income tax | 22% |
| | Wealth tax | 1% |
| | Treasury | $100,000 |
| | Stimulus rate | 5% of treasury |
| **Central Bank** | Reserves | $500,000 |
| | Money supply | $5,000,000 |
| | Target rate | 5% |
| | Inflation target | 2% |
| **Banking** | Deposit interest | 2% annually |
| | Loan interest | 7% annually |
| | Reserve ratio | 10% |
| **Time** | Tick rate | 1000ms |

---

## Architecture

### Entity-Component-System (ECS)
Econos uses an ECS pattern for flexibility:

- **Entities**: Objects with unique IDs (Participant, Government, CentralBank, etc.)
- **Components**: Data containers attached to entities (Wallet, Inventory, Labor, Needs, Lifespan)
- **Systems**: Logic that processes entities each tick

### Directory Structure

```
src/
├── lib/
│   ├── engine/           # Core simulation engine
│   │   ├── SimulationEngine.ts   # Main orchestrator
│   │   ├── Clock.ts              # Time management
│   │   ├── EventBus.ts           # Event system
│   │   └── EntityManager.ts      # Entity lifecycle
│   ├── entities/base/
│   │   ├── Entity.ts             # Base entity class
│   │   └── Component.ts          # All components
│   ├── systems/                  # 9 simulation systems
│   ├── config/presets/
│   │   └── base.ts               # Default configuration
│   ├── state/
│   │   └── SimulationStore.ts    # Zustand store
│   └── utils/
│       ├── id.ts                 # Entity ID generation
│       └── random.ts             # Seeded RNG
├── components/
│   ├── ui/                       # GlassPanel, StatsCard, Ticker, etc.
│   └── dashboard/                # DashboardLayout, MetricsPanel, EventLog
├── styles/
│   ├── glassmorphism.css         # Glass effects
│   └── bloomberg.css             # Terminal aesthetic
├── types/
│   └── index.ts                  # TypeScript definitions
└── app/
    ├── page.tsx                  # Landing page
    └── simulation/page.tsx       # Dashboard
```

### Tech Stack
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **State**: Zustand with Immer
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React

---

## Current Status

### Fully Working
- Population dynamics (births, aging, deaths)
- Employment and wage system
- Asset production (mining, farming, manufacturing)
- Banking (deposits, loans, interest, fractional reserve)
- Taxation and government spending
- Central bank operations (interest rates, QE/QT toggles)
- Asset decay and destruction
- Real-time metrics and event logging
- Glassmorphism + Bloomberg terminal UI

### Partially Implemented
- Market prices (simplified random walk, not fully demand-driven)
- Production chains (events fire but resources don't fully flow)
- Job matching (random chance, not skill-based)
- GDP and inflation calculations

### Future Improvements
- User controls to adjust policies during simulation
- Skill-based job matching
- Full production chain resource flows
- Wealth inheritance on death
- Multiple simulation presets
- Export/import simulation state
- Supabase integration for persistence
- Web Workers for better performance at scale

---

## License

MIT
