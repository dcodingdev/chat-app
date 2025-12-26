import Link from 'next/link';

export default function Home() {
  return (
    <main className="landing-page">
      <div className="landing-container">
        <div className="landing-hero">
          <div className="hero-badge">
            <span className="badge-dot"></span>
            Real-time Messaging
          </div>
          <h1 className="hero-title">
            Connect & Chat <br />
            <span className="gradient-text">In Real-Time</span>
          </h1>
          <p className="hero-description">
            A modern chat application built with Next.js, Socket.IO, and Redis.
            Experience seamless real-time communication with your team.
          </p>
          <div className="hero-actions">
            <Link href="/signup" className="btn-primary-large">
              Get Started
            </Link>
            <Link href="/login" className="btn-secondary-large">
              Sign In
            </Link>
          </div>
        </div>

        <div className="landing-features">
          <div className="feature-card">
            <div className="feature-icon">⚡</div>
            <h3>Real-Time Messaging</h3>
            <p>Instant message delivery powered by Socket.IO</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔒</div>
            <h3>Secure Authentication</h3>
            <p>JWT-based authentication with secure cookies</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">💬</div>
            <h3>Chat Rooms</h3>
            <p>Create and join rooms for organized conversations</p>
          </div>
        </div>
      </div>
    </main>
  );
}
