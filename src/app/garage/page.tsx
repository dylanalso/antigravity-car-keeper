"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { getVehiclesByUser, addVehicle, updateVehicle, Vehicle } from '@/lib/firebase/services/vehicle';
import { uploadFile } from '@/lib/firebase/services/storage';

export default function GaragePage() {
  const { user, loading: authLoading } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Add vehicle state
  const [isAdding, setIsAdding] = useState(false);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [newVehicle, setNewVehicle] = useState<Partial<Vehicle>>({
    name: '',
    make: '',
    model: '',
    year: new Date().getFullYear(),
    transmission: 'Automatic',
    specs: '',
    isPublic: true,
    vin: '',
    licensePlate: '',
    engineVariant: '',
    transmissionModel: '',
    oilType: '',
    oilCapacity: '',
    coolantCapacity: '',
    powerSteeringFluid: '',
    oilFilterPart: '',
    tireSizes: '',
    brakePadsPart: '',
    sparkPlugPart: '',
    batteryGroupSize: '',
    wiperSizes: ''
  });

  useEffect(() => {
    if (user) {
      fetchVehicles(user.uid);
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  const fetchVehicles = async (uid: string) => {
    setLoading(true);
    try {
      const data = await getVehiclesByUser(uid);
      setVehicles(data);
    } catch (error) {
      console.error("Error fetching vehicles:", error);
    }
    setLoading(false);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setAddingVehicle(true);
    try {
      const vehicleData: Partial<Vehicle> = {
        ownerUid: user.uid,
        ...newVehicle,
        createdAt: new Date()
      };
      
      const id = await addVehicle(vehicleData as Omit<Vehicle, 'id'>);
      
      if (profilePhoto) {
        const photoUrl = await uploadFile(`vehicles/${id}/profile`, profilePhoto);
        await updateVehicle(id, { photoUrl });
        vehicleData.photoUrl = photoUrl;
      }

      setVehicles([...vehicles, { id, ...vehicleData } as Vehicle]);
      setIsAdding(false);
      setProfilePhoto(null);
      setNewVehicle({ 
        name: '', make: '', model: '', year: new Date().getFullYear(), transmission: 'Automatic', specs: '', isPublic: true,
        vin: '', licensePlate: '', engineVariant: '', transmissionModel: '', oilType: '', oilCapacity: '', coolantCapacity: '',
        powerSteeringFluid: '', oilFilterPart: '', tireSizes: '', brakePadsPart: '', sparkPlugPart: '', batteryGroupSize: '', wiperSizes: ''
      }); // reset form
    } catch (error) {
      console.error("Error adding vehicle:", error);
      alert("Failed to add vehicle. Make sure your database permissions allow writing.");
    }
    setAddingVehicle(false);
  };

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading Garage...</p></div>;
  }

  if (!user) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Sign In Required</h2>
        <p>Please sign in to view your garage.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      <div className="flex-between" style={{ marginBottom: 'var(--space-6)' }}>
        <h1>My Garage</h1>
        <button 
          className="btn-primary" 
          onClick={() => setIsAdding(!isAdding)}
        >
          {isAdding ? 'Cancel' : 'Add Vehicle'}
        </button>
      </div>

      {isAdding && (
        <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-6)' }}>
          <h2 style={{ marginBottom: 'var(--space-4)' }}>Add New Vehicle</h2>
          <form onSubmit={handleAddVehicle}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Nickname / Name (Optional)</label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder='e.g. "The Daily", "Track Toy"' 
                  value={newVehicle.name || ''} 
                  onChange={e => setNewVehicle({...newVehicle, name: e.target.value})} 
                />
              </div>
              <div>
                <label className="input-label">Profile Picture (Optional)</label>
                <input 
                  type="file" 
                  accept="image/*"
                  className="input-field" 
                  onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                      setProfilePhoto(e.target.files[0]);
                    }
                  }}
                  style={{ padding: '0.4rem' }}
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Make</label>
                <input 
                  type="text" 
                  required 
                  className="input-field" 
                  placeholder="e.g. Toyota" 
                  value={newVehicle.make} 
                  onChange={e => setNewVehicle({...newVehicle, make: e.target.value})} 
                />
              </div>
              <div>
                <label className="input-label">Model</label>
                <input 
                  type="text" 
                  required 
                  className="input-field" 
                  placeholder="e.g. Supra" 
                  value={newVehicle.model} 
                  onChange={e => setNewVehicle({...newVehicle, model: e.target.value})} 
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Year</label>
                <input 
                  type="number" 
                  required 
                  className="input-field" 
                  min="1900" 
                  max={new Date().getFullYear() + 1} 
                  value={newVehicle.year} 
                  onChange={e => setNewVehicle({...newVehicle, year: parseInt(e.target.value)})} 
                />
              </div>
              <div>
                <label className="input-label">Transmission</label>
                <select 
                  className="input-field" 
                  value={newVehicle.transmission} 
                  onChange={e => setNewVehicle({...newVehicle, transmission: e.target.value as any})}
                >
                  <option value="Automatic">Automatic</option>
                  <option value="Manual">Manual</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label className="input-label">Vehicle Story</label>
              <textarea 
                className="input-field" 
                rows={3} 
                placeholder="Modifications, trim level..." 
                value={newVehicle.specs || ''} 
                onChange={e => setNewVehicle({...newVehicle, specs: e.target.value})} 
              />
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <button type="button" className="btn-secondary" onClick={() => setShowAdvanced(!showAdvanced)} style={{ width: '100%' }}>
                {showAdvanced ? 'Hide Advanced Details' : 'Advanced Details'}
              </button>
            </div>

            {showAdvanced && (
              <div className="animate-fade-in" style={{ padding: 'var(--space-4)', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-4)' }}>
                <h3 style={{ marginBottom: 'var(--space-4)' }}>Advanced Details</h3>
                
                <h4 style={{ marginBottom: 'var(--space-2)' }}>Basic Info</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">VIN</label>
                    <input type="text" className="input-field" value={newVehicle.vin || ''} onChange={e => setNewVehicle({...newVehicle, vin: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">License Plate</label>
                    <input type="text" className="input-field" value={newVehicle.licensePlate || ''} onChange={e => setNewVehicle({...newVehicle, licensePlate: e.target.value})} />
                  </div>
                </div>

                <h4 style={{ marginBottom: 'var(--space-2)' }}>Engine & Powertrain</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Engine Variant</label>
                    <input type="text" className="input-field" value={newVehicle.engineVariant || ''} onChange={e => setNewVehicle({...newVehicle, engineVariant: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Transmission Model</label>
                    <input type="text" className="input-field" value={newVehicle.transmissionModel || ''} onChange={e => setNewVehicle({...newVehicle, transmissionModel: e.target.value})} />
                  </div>
                </div>

                <h4 style={{ marginBottom: 'var(--space-2)' }}>Fluids & Capacities</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Oil Type & Capacity</label>
                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                      <input type="text" className="input-field" placeholder="Type (e.g. 5W-30)" value={newVehicle.oilType || ''} onChange={e => setNewVehicle({...newVehicle, oilType: e.target.value})} />
                      <input type="text" className="input-field" placeholder="Capacity" value={newVehicle.oilCapacity || ''} onChange={e => setNewVehicle({...newVehicle, oilCapacity: e.target.value})} />
                    </div>
                  </div>
                  <div>
                    <label className="input-label">Coolant Capacity</label>
                    <input type="text" className="input-field" value={newVehicle.coolantCapacity || ''} onChange={e => setNewVehicle({...newVehicle, coolantCapacity: e.target.value})} />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="input-label">Power Steering Fluid Type & Capacity</label>
                    <input type="text" className="input-field" value={newVehicle.powerSteeringFluid || ''} onChange={e => setNewVehicle({...newVehicle, powerSteeringFluid: e.target.value})} />
                  </div>
                </div>

                <h4 style={{ marginBottom: 'var(--space-2)' }}>Consumables & Parts</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Oil Filter Part #</label>
                    <input type="text" className="input-field" value={newVehicle.oilFilterPart || ''} onChange={e => setNewVehicle({...newVehicle, oilFilterPart: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Tire Sizes</label>
                    <input type="text" className="input-field" placeholder="e.g. 245/40R19" value={newVehicle.tireSizes || ''} onChange={e => setNewVehicle({...newVehicle, tireSizes: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Brake Pads Part #</label>
                    <input type="text" className="input-field" value={newVehicle.brakePadsPart || ''} onChange={e => setNewVehicle({...newVehicle, brakePadsPart: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Spark Plug Part #</label>
                    <input type="text" className="input-field" value={newVehicle.sparkPlugPart || ''} onChange={e => setNewVehicle({...newVehicle, sparkPlugPart: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Battery Group Size</label>
                    <input type="text" className="input-field" value={newVehicle.batteryGroupSize || ''} onChange={e => setNewVehicle({...newVehicle, batteryGroupSize: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Windshield Wiper Sizes</label>
                    <input type="text" className="input-field" value={newVehicle.wiperSizes || ''} onChange={e => setNewVehicle({...newVehicle, wiperSizes: e.target.value})} />
                  </div>
                </div>
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={addingVehicle} style={{ width: '100%' }}>
              {addingVehicle ? 'Saving...' : 'Save Vehicle'}
            </button>
          </form>
        </div>
      )}

      {vehicles.length === 0 && !isAdding ? (
        <div className="glass-panel flex-center" style={{ padding: 'var(--space-12) 0', flexDirection: 'column' }}>
          <h3 style={{ color: 'var(--text-muted)' }}>Your garage is empty.</h3>
          <p>Add your first vehicle to start tracking maintenance and stats!</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-4)' }}>
          {vehicles.map(vehicle => (
            <Link href={`/garage/${vehicle.id}`} key={vehicle.id}>
              <div className="glass-panel animate-fade-in" style={{ cursor: 'pointer', height: '100%', display: 'flex', flexDirection: 'column' }}>
                {vehicle.photoUrl && (
                  <div style={{ width: '100%', height: '200px', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: 'var(--space-4)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={vehicle.photoUrl} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                )}
                <h3 style={{ marginBottom: 'var(--space-1)' }}>
                  {vehicle.name || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                </h3>
                {vehicle.name && <p style={{ margin: 0, marginBottom: 'var(--space-1)', fontWeight: 500 }}>{vehicle.year} {vehicle.make} {vehicle.model}</p>}
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>{vehicle.transmission}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
