# AlphaTrack - Stock Trading Simulator

A full-featured paper trading platform built with Next.js and Supabase. Practice stock trading with real-time market simulations, compete on leaderboards, and track your portfolio performance.

## Features

- Paper trading with $100,000 starting balance
- 42+ tradeable securities across multiple sectors
- Real-time price simulation using Geometric Brownian Motion
- Market and limit order support
- Portfolio tracking with P&L calculations
- Performance charts and daily snapshots
- Leaderboard and rankings
- Complete trade history

## Environment Variables

This project requires the following environment variables to connect to Supabase:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### For Local Development

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. The values are already configured for the AlphaTrack Supabase instance

### For Deployment (Netlify, Vercel, etc.)

When deploying to a hosting platform, you need to add these environment variables in your hosting platform's dashboard:

#### Netlify
1. Go to Site settings > Environment variables
2. Add both variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://twseltknfylxtriqlghx.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR3c2VsdGtuZnlseHRyaXFsZ2h4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4MDI1MjIsImV4cCI6MjA4MTM3ODUyMn0.Wy9E6B-lY0EVkVafM3Jd4nQCPGLZp428blSDfqsjpl4`

#### Vercel
1. Go to Project Settings > Environment Variables
2. Add both variables with the values above

#### Other Platforms
Add the environment variables through your platform's environment configuration interface.

## Getting Started

### Install Dependencies

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Build for Production

```bash
npm run build
```

## Database

The application uses Supabase for:
- User authentication (email/password)
- Real-time data storage
- Row Level Security for data protection
- Edge Functions for market data updates

## Market Data Updates

An Edge Function automatically updates stock prices every minute using a Geometric Brownian Motion model. Each stock has custom volatility and drift parameters for realistic price movements.

## Tech Stack

- **Frontend**: Next.js 13, React, TypeScript
- **Styling**: Tailwind CSS
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth
- **Charts**: Recharts
- **Icons**: Lucide React

## Project Structure

```
app/
├── components/        # Reusable UI components
├── context/          # React context providers
├── dashboard/        # Main dashboard page
├── history/          # Transaction history
├── leaderboard/      # User rankings
├── login/            # Authentication
├── orders/           # Pending orders
├── portfolio/        # Portfolio overview
├── signup/           # User registration
└── trade/            # Trading interface

lib/
├── services/         # Business logic services
└── supabase/         # Supabase client and types

supabase/
├── functions/        # Edge Functions
└── migrations/       # Database migrations
```

## License

MIT
