import Link from 'next/link';

export default function Home() {
  return (
    <div style={{ textAlign: 'center', marginTop: 'var(--space-12)', paddingBottom: 'var(--space-12)' }}>
      <h1 className="animate-fade-in" style={{ fontSize: '4rem', marginBottom: 'var(--space-4)' }}>
        Your Garage in the Cloud
      </h1>
      <p className="animate-fade-in" style={{ fontSize: '1.25rem', maxWidth: '600px', margin: '0 auto var(--space-8) auto', animationDelay: '0.1s' }}>
        Track maintenance, view analytics, and connect with a community of enthusiasts. Car Keeper makes managing your vehicles effortless and social.
      </p>

      <div className="animate-fade-in flex-center" style={{ gap: 'var(--space-4)', animationDelay: '0.2s' }}>
        <Link href="/garage">
          <button className="btn-primary" style={{ padding: 'var(--space-4) var(--space-6)', fontSize: '1.125rem' }}>
            Get Started
          </button>
        </Link>
        <Link href="/explore">
          <button className="btn-secondary" style={{ padding: 'var(--space-4) var(--space-6)', fontSize: '1.125rem' }}>
            Explore Community
          </button>
        </Link>
      </div>

      <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-6)', marginTop: 'var(--space-12)', textAlign: 'left', animationDelay: '0.3s' }}>
        <div className="glass-panel">
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 'var(--space-2)' }}>Maintenance Logs</h3>
          <p style={{ margin: 0 }}>Keep detailed records of every service, mod, and repair. Never lose a service history again.</p>
        </div>
        <div className="glass-panel">
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 'var(--space-2)' }}>Social Garage</h3>
          <p style={{ margin: 0 }}>Share your build, follow other enthusiasts, and get inspired by what others are doing.</p>
        </div>
        <div className="glass-panel">
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 'var(--space-2)' }}>Smart Analytics</h3>
          <p style={{ margin: 0 }}>See how your car compares to others. Discover fun stats while keeping your data private.</p>
        </div>
      </div>
    </div>
  );
}
