"use client";

import { useEffect, useState } from 'react';
import { getPublicVehicles, Vehicle } from '@/lib/firebase/services/vehicle';
import { useAuth } from '@/context/AuthContext';
import { getUserProfile } from '@/lib/firebase/services/user';
import Link from 'next/link';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface Stats {
  totalVehicles: number;
  manualPercentage: number;
  autoPercentage: number;
  topMakes: { name: string; count: number }[];
  averageYear: number;
  yearDistribution: { year: string; count: number }[];
  communityAverageMpg: number | null;
  communityCostPerMile: number | null;
}

export default function StatsPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [measurementSystem, setMeasurementSystem] = useState<'imperial' | 'metric'>('imperial');

  useEffect(() => {
    fetchStats();
  }, [user]);

  const fetchStats = async () => {
    setLoading(true);
    try {
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile?.measurementSystem) setMeasurementSystem(profile.measurementSystem);
      }

      const vehicles = await getPublicVehicles();
      
      if (vehicles.length === 0) {
        setStats({
          totalVehicles: 0,
          manualPercentage: 0,
          autoPercentage: 0,
          topMakes: [],
          averageYear: new Date().getFullYear(),
          yearDistribution: [],
          communityAverageMpg: null,
          communityCostPerMile: null
        });
        setLoading(false);
        return;
      }

      const totalVehicles = vehicles.length;
      
      // Transmission stats
      const manualCount = vehicles.filter(v => v.transmission === 'Manual').length;
      const autoCount = vehicles.filter(v => v.transmission === 'Automatic').length;
      const manualPercentage = Math.round((manualCount / totalVehicles) * 100);
      const autoPercentage = Math.round((autoCount / totalVehicles) * 100);

      // Make stats
      const makeCounts: Record<string, number> = {};
      let totalYear = 0;
      
      const yearCounts: Record<number, number> = {};
      
      let mpgSum = 0;
      let mpgCount = 0;
      let costSum = 0;
      let costCount = 0;

      vehicles.forEach(v => {
        const make = v.make.trim().toUpperCase();
        makeCounts[make] = (makeCounts[make] || 0) + 1;
        totalYear += v.year;
        yearCounts[v.year] = (yearCounts[v.year] || 0) + 1;

        if (v.averageMpg !== undefined && v.averageMpg > 0) {
          mpgSum += v.averageMpg;
          mpgCount++;
        }
        if (v.costPerMile !== undefined && v.costPerMile > 0) {
          costSum += v.costPerMile;
          costCount++;
        }
      });

      const topMakes = Object.entries(makeCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5); // top 5

      const averageYear = Math.round(totalYear / totalVehicles);

      const minYear = Math.min(...Object.keys(yearCounts).map(Number));
      const maxYear = Math.max(...Object.keys(yearCounts).map(Number));
      const yearDistribution = [];
      for (let y = minYear; y <= maxYear; y++) {
        yearDistribution.push({ year: y.toString(), count: yearCounts[y] || 0 });
      }
      
      const communityAverageMpg = mpgCount > 0 ? mpgSum / mpgCount : null;
      const communityCostPerMile = costCount > 0 ? costSum / costCount : null;

      setStats({
        totalVehicles,
        manualPercentage,
        autoPercentage,
        topMakes,
        averageYear,
        yearDistribution,
        communityAverageMpg,
        communityCostPerMile
      });

    } catch (error) {
      console.error("Error fetching stats:", error);
      // Fallback if there are any firestore permission errors on other global queries
      setStats({
        totalVehicles: 0,
        manualPercentage: 0,
        autoPercentage: 0,
        topMakes: [],
        averageYear: new Date().getFullYear(),
        yearDistribution: [],
        communityAverageMpg: null,
        communityCostPerMile: null
      });
    }
    setLoading(false);
  };

  if (loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Crunching numbers...</p></div>;
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <h1 style={{ marginBottom: 'var(--space-2)' }}>Community Stats</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--space-6)' }}>Insights from all the vehicles registered on Car Keeper.</p>

      {stats?.totalVehicles === 0 ? (
        <div className="glass-panel flex-center" style={{ padding: 'var(--space-8) 0', flexDirection: 'column' }}>
          <p>Not enough data yet. Add a vehicle to your garage to get started!</p>
          <Link href="/garage">
            <button className="btn-primary" style={{ marginTop: 'var(--space-4)' }}>Go to Garage</button>
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 'var(--space-4)' }}>
          
          {/* Total Vehicles */}
          <div className="glass-panel animate-fade-in flex-center" style={{ flexDirection: 'column', padding: 'var(--space-6)' }}>
            <span style={{ fontSize: '3rem', fontWeight: 'bold', background: 'var(--accent-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              {stats?.totalVehicles}
            </span>
            <span style={{ color: 'var(--text-muted)', fontWeight: 500, marginTop: 'var(--space-2)' }}>Total Vehicles Registered</span>
          </div>

          {/* Average Year Graph */}
          <div className="glass-panel animate-fade-in flex-center" style={{ flexDirection: 'column', padding: 'var(--space-6)', gridColumn: '1 / -1' }}>
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <h2 style={{ margin: 0 }}>Vehicle Age Distribution</h2>
              <span style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-primary)' }}>Avg: {stats?.averageYear}</span>
            </div>
            {stats?.yearDistribution.length ? (
              <div style={{ width: '100%', height: '250px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.yearDistribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="year" 
                      tick={{ fill: 'var(--text-muted)' }} 
                      tickLine={false} 
                      axisLine={false} 
                      minTickGap={30}
                    />
                    <YAxis 
                      allowDecimals={false} 
                      tick={{ fill: 'var(--text-muted)' }} 
                      tickLine={false} 
                      axisLine={false} 
                    />
                    <Tooltip 
                      contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)' }} 
                      itemStyle={{ color: 'var(--text-primary)' }}
                      labelStyle={{ color: 'var(--text-muted)', fontWeight: 'bold', marginBottom: '4px' }}
                      formatter={(value: number) => [value, 'Vehicles']}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="count" 
                      stroke="var(--accent-primary)" 
                      strokeWidth={3} 
                      fillOpacity={1} 
                      fill="url(#colorCount)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)' }}>Not enough data to display graph.</p>
            )}
          </div>

          {/* Community Cost & Fuel Stats */}
          {stats?.communityAverageMpg !== null && stats?.communityAverageMpg !== undefined && (
            <div className="glass-panel animate-fade-in flex-center" style={{ flexDirection: 'column', padding: 'var(--space-6)' }}>
              <span style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--accent-primary)' }}>
                {measurementSystem === 'metric' ? (235.215 / stats.communityAverageMpg!).toFixed(1) : stats.communityAverageMpg!.toFixed(1)}
              </span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 500, marginTop: 'var(--space-2)' }}>Community Avg. {measurementSystem === 'metric' ? 'L/100km' : 'MPG'}</span>
            </div>
          )}

          {stats?.communityCostPerMile !== null && stats?.communityCostPerMile !== undefined && (
            <div className="glass-panel animate-fade-in flex-center" style={{ flexDirection: 'column', padding: 'var(--space-6)' }}>
              <span style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--accent-primary)' }}>
                ${measurementSystem === 'metric' ? (stats.communityCostPerMile! / 1.60934).toFixed(2) : stats.communityCostPerMile!.toFixed(2)}
              </span>
              <span style={{ color: 'var(--text-muted)', fontWeight: 500, marginTop: 'var(--space-2)' }}>Community Cost / {measurementSystem === 'metric' ? 'km' : 'mi'}</span>
            </div>
          )}

          {/* Transmission Stats */}
          <div className="glass-panel animate-fade-in" style={{ padding: 'var(--space-6)', gridColumn: '1 / -1' }}>
            <h2 style={{ marginBottom: 'var(--space-4)' }}>Transmissions</h2>
            <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
              <div style={{ flex: 1, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', height: '24px', display: 'flex' }}>
                <div style={{ width: `${stats?.manualPercentage}%`, background: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '0.75rem', fontWeight: 'bold' }}>
                  {(stats?.manualPercentage || 0) > 5 ? `${stats?.manualPercentage}%` : ''}
                </div>
                <div style={{ width: `${stats?.autoPercentage}%`, background: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '0.75rem', fontWeight: 'bold' }}>
                  {(stats?.autoPercentage || 0) > 5 ? `${stats?.autoPercentage}%` : ''}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-2)', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              <span><span style={{ display: 'inline-block', width: '10px', height: '10px', background: 'var(--accent-primary)', borderRadius: '50%', marginRight: '6px' }}></span>Manual ({stats?.manualPercentage}%)</span>
              <span><span style={{ display: 'inline-block', width: '10px', height: '10px', background: 'var(--text-muted)', borderRadius: '50%', marginRight: '6px' }}></span>Automatic ({stats?.autoPercentage}%)</span>
            </div>
          </div>

          {/* Top Makes */}
          <div className="glass-panel animate-fade-in" style={{ padding: 'var(--space-6)', gridColumn: '1 / -1' }}>
            <h2 style={{ marginBottom: 'var(--space-4)' }}>Most Popular Makes</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {stats?.topMakes.map((make, idx) => (
                <div key={make.name} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <span style={{ fontWeight: 'bold', color: 'var(--text-muted)', width: '20px' }}>#{idx + 1}</span>
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-secondary)', padding: 'var(--space-2) var(--space-4)', borderRadius: 'var(--radius-md)' }}>
                    <span style={{ fontWeight: 500 }}>{make.name}</span>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 'bold' }}>{make.count} vehicles</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
