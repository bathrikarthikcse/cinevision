# CineVision — 2D & 3D Cinema Seating & Walkthrough Platform

> **Don't Just Book a Seat. Experience It First.**

CineVision is a professional virtual cinema seat selection and auditorium exploration platform built with **React**, **TypeScript**, **Three.js**, **React Three Fiber**, and **Tailwind CSS**. It enables moviegoers and cinema planners to explore realistic 3D auditorium architecture, preview exact sightlines and viewing angles from every individual seat toward the 14-meter curved screen, walk down the aisles in first-person, and select their ideal seats with confidence.

---

## Core Product Experiences

1. **Interactive 2D Cinema Seat Selection**
   - Top-down visual floorplan across 10 stepped stadium rows (Rows A–J, 150 rocker seats).
   - Differentiates Standard ($15.00), Prime / Sweet Spot ($18.50), and VIP Recliner ($22.00) tiers.
   - Shows pre-occupied vs. available seats with instant selection/deselection.
   - Live order calculation: selected seat numbers, ticket count, and total price summary.
   - Direct launch into 3D Seated View or Walk to Seat.

2. **Immersive 3D Auditorium Exploration & Seating**
   - Preserves authentic developer auditorium geometry (`/models/theatre.glb`) with realistic materials and cinematic lighting.
   - Smooth 360-degree orbit camera navigation with boundary collision prevention.
   - Exact seated eye-height positioning and viewing perspective toward the curved 14m screen.
   - Interactive 3D seat picking with live row/seat/price HUD.
   - Sightline cone visualizer and viewing angle metrics (distance, FOV span, and vertical gaze angle).

3. **First-Person Auditorium Walkthrough**
   - Walk freely down aisles and between stadium rows using keyboard (WASD / Arrow Keys) and mouse look.
   - Smooth physical collision detection against seat blocks and auditorium walls.
   - Approach seats to view proximity prompts and press **E** or click to sit down immediately.
   - Intuitive on-screen controls and instant exit to 3D Orbit.

---

## Tech Stack

- **Framework**: React 19 + Vite + TypeScript
- **3D Graphics**: Three.js, React Three Fiber, React Three Drei
- **Styling**: Tailwind CSS v4
- **Testing & Verification**: Node test runner (`node:test`), TypeScript compiler checks

---

## Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- npm, pnpm, or bun

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/bathrikarthikcse/cinevision.git
   cd cinevision
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Build & Production

To build for production with GitHub Pages compatibility (`/cinevision/` base path):

```bash
npm run build
```

Preview production build locally:

```bash
npm run preview
```

---

## Deployment

Automated deployment is configured via `.github/workflows/deploy.yml` to publish to:
**https://bathrikarthikcse.github.io/cinevision/**

---

## License

MIT License.
