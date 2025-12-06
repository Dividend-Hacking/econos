/**
 * Econos Landing Page
 *
 * Entry point for the economic simulation application.
 * Displays a hero section with glassmorphism styling and
 * a call-to-action to start a new simulation.
 */

import Link from 'next/link';
import {
  TrendingUp,
  Users,
  Building,
  Landmark,
  DollarSign,
  BarChart3,
  Play,
} from 'lucide-react';

/**
 * Feature card data - describes the main simulation components.
 */
const features = [
  {
    icon: Users,
    title: 'Participants',
    description: 'Simulate thousands of economic actors who work, produce, consume, save, and invest.',
  },
  {
    icon: Landmark,
    title: 'Government',
    description: 'Control fiscal policy with tax rates and spending programs.',
  },
  {
    icon: Building,
    title: 'Central Bank',
    description: 'Manage monetary policy, interest rates, and money supply.',
  },
  {
    icon: DollarSign,
    title: 'Banking',
    description: 'Fractional reserve banking with deposits, loans, and money creation.',
  },
  {
    icon: BarChart3,
    title: 'Resources',
    description: 'Mine, farm, refine, and manufacture through complete supply chains.',
  },
  {
    icon: TrendingUp,
    title: 'Markets',
    description: 'Dynamic pricing through supply and demand interactions.',
  },
];

/**
 * Landing page component.
 * Displays the app overview and navigation to the simulation.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a1a] text-white relative overflow-hidden">
      {/* Background orbs - creates the glassmorphism backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {/* Purple orb - top left */}
        <div
          className="absolute w-[600px] h-[600px] rounded-full blur-[120px] opacity-50"
          style={{
            background: 'radial-gradient(circle, rgba(139, 92, 246, 0.6) 0%, transparent 70%)',
            top: '-200px',
            left: '-200px',
          }}
        />
        {/* Pink orb - top right */}
        <div
          className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-40"
          style={{
            background: 'radial-gradient(circle, rgba(236, 72, 153, 0.5) 0%, transparent 70%)',
            top: '100px',
            right: '-150px',
          }}
        />
        {/* Blue orb - bottom left */}
        <div
          className="absolute w-[400px] h-[400px] rounded-full blur-[120px] opacity-40"
          style={{
            background: 'radial-gradient(circle, rgba(59, 130, 246, 0.5) 0%, transparent 70%)',
            bottom: '10%',
            left: '10%',
          }}
        />
        {/* Cyan orb - bottom right */}
        <div
          className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(6, 182, 212, 0.5) 0%, transparent 70%)',
            bottom: '-100px',
            right: '20%',
          }}
        />
      </div>

      {/* Content layer - sits above the orbs */}
      <div className="relative z-10">
        {/* Hero Section - main call to action */}
        <section className="flex flex-col items-center justify-center min-h-screen px-4 py-20">
          {/* App title with gradient text */}
          <div className="mb-8 text-center">
            <h1 className="text-6xl md:text-8xl font-bold mb-4">
              <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                ECONOS
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-white/60 max-w-2xl">
              A macro-economic simulation engine for exploring monetary policy,
              fiscal decisions, and market dynamics.
            </p>
          </div>

          {/* Primary CTA button */}
          <Link
            href="/simulation"
            className="group flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-xl text-white font-semibold text-lg shadow-2xl shadow-purple-500/30 hover:shadow-purple-500/50 transition-all duration-300 hover:scale-105"
          >
            <Play className="w-5 h-5" />
            <span>Start Simulation</span>
          </Link>

          {/* Scroll indicator - bouncing arrow */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce">
            <div className="w-6 h-10 rounded-full border-2 border-white/30 flex items-start justify-center p-2">
              <div className="w-1 h-2 bg-white/50 rounded-full" />
            </div>
          </div>
        </section>

        {/* Features Section - describes simulation capabilities */}
        <section className="py-20 px-4">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-4">
              Simulate a Complete Economy
            </h2>
            <p className="text-white/50 text-center mb-16 max-w-2xl mx-auto">
              Model the interactions between participants, government, central bank,
              and markets to understand how economic policies affect outcomes.
            </p>

            {/* Feature cards grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={index}
                    className="group p-6 bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl hover:bg-white/10 hover:border-white/20 transition-all duration-300"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Icon className="w-6 h-6 text-purple-400" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                    <p className="text-white/50 text-sm">{feature.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section - step by step process */}
        <section className="py-20 px-4 border-t border-white/10">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-2xl font-bold mb-4">How It Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
              {/* Step 1 */}
              <div>
                <div className="text-4xl font-bold text-purple-400 mb-2">01</div>
                <h3 className="font-semibold mb-2">Configure</h3>
                <p className="text-white/50 text-sm">
                  Set initial parameters like population, tax rates, interest rates,
                  and resource availability.
                </p>
              </div>
              {/* Step 2 */}
              <div>
                <div className="text-4xl font-bold text-pink-400 mb-2">02</div>
                <h3 className="font-semibold mb-2">Simulate</h3>
                <p className="text-white/50 text-sm">
                  Watch the economy evolve as participants make decisions,
                  trade resources, and respond to policies.
                </p>
              </div>
              {/* Step 3 */}
              <div>
                <div className="text-4xl font-bold text-cyan-400 mb-2">03</div>
                <h3 className="font-semibold mb-2">Analyze</h3>
                <p className="text-white/50 text-sm">
                  Track metrics like GDP, inflation, employment, and wealth
                  distribution over time.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-8 px-4 border-t border-white/10">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-white/30 text-sm">
              ECONOS - Economic Simulation Engine
            </div>
            <Link
              href="/simulation"
              className="text-purple-400 hover:text-purple-300 transition-colors text-sm"
            >
              Launch Simulation →
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
