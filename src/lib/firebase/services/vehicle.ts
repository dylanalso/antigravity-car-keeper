import { collection, doc, getDoc, getDocs, query, updateDoc, where, addDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config';
import { createFeedPost } from './feed';

export interface Vehicle {
  id?: string;
  ownerUid: string;
  sharedWith?: string[]; // Array of user UIDs who are co-owners
  name?: string;
  make: string;
  model: string;
  year: number;
  transmission: 'Automatic' | 'Manual' | 'Other';
  specs: string;
  isPublic: boolean;
  createdAt: Date;
  photoUrl?: string;

  // Basic Details
  vin?: string;
  licensePlate?: string;
  initialOdometer?: number;
  averageMpg?: number;
  costPerMile?: number;

  // Engine & Powertrain
  engineVariant?: string;
  transmissionModel?: string;

  // Fluids & Capacities
  oilType?: string;
  oilCapacity?: string;
  coolantCapacity?: string;
  powerSteeringFluid?: string;

  // Consumables & Part Numbers
  oilFilterPart?: string;
  tireSizes?: string;
  brakePadsPart?: string;
  sparkPlugPart?: string;
  batteryGroupSize?: string;
  wiperSizes?: string;
}

export const addVehicle = async (vehicleData: Omit<Vehicle, 'id'>) => {
  const vehiclesRef = collection(db, 'vehicles');
  const docRef = await addDoc(vehiclesRef, vehicleData);
  
  if (vehicleData.isPublic) {
    await createFeedPost({
      ownerUid: vehicleData.ownerUid,
      type: 'VEHICLE_ADDED',
      vehicleId: docRef.id,
      vehicleName: `${vehicleData.year} ${vehicleData.make} ${vehicleData.model}`
    });
  }
  
  return docRef.id;
};

export const updateVehicle = async (vehicleId: string, vehicleData: Partial<Omit<Vehicle, 'id' | 'createdAt'>>) => {
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  await updateDoc(vehicleRef, vehicleData);
};

export const deleteVehicle = async (vehicleId: string) => {
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  await deleteDoc(vehicleRef);
};

export const getVehiclesByUser = async (uid: string): Promise<Vehicle[]> => {
  const vehiclesRef = collection(db, 'vehicles');
  
  const ownerQuery = query(vehiclesRef, where('ownerUid', '==', uid));
  const sharedQuery = query(vehiclesRef, where('sharedWith', 'array-contains', uid));
  
  const [ownerSnap, sharedSnap] = await Promise.all([
    getDocs(ownerQuery),
    getDocs(sharedQuery)
  ]);
  
  const vehiclesMap = new Map<string, Vehicle>();
  
  ownerSnap.docs.forEach(doc => {
    vehiclesMap.set(doc.id, { id: doc.id, ...doc.data() } as Vehicle);
  });
  
  sharedSnap.docs.forEach(doc => {
    vehiclesMap.set(doc.id, { id: doc.id, ...doc.data() } as Vehicle);
  });
  
  return Array.from(vehiclesMap.values());
};

export const getFeedVehicles = async (uids: string[]): Promise<Vehicle[]> => {
  if (!uids || uids.length === 0) return [];
  
  const vehiclesRef = collection(db, 'vehicles');
  // Firestore 'in' query supports up to 30 values, which is enough for our simple feed right now
  const q = query(
    vehiclesRef, 
    where('ownerUid', 'in', uids.slice(0, 30)),
    where('isPublic', '==', true)
  );
  
  const snap = await getDocs(q);
  const vehicles = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Vehicle);
  
  // Sort descending by created date in memory
  return vehicles.sort((a, b) => {
    const timeA = (a.createdAt as any)?.toMillis ? (a.createdAt as any).toMillis() : new Date(a.createdAt).getTime();
    const timeB = (b.createdAt as any)?.toMillis ? (b.createdAt as any).toMillis() : new Date(b.createdAt).getTime();
    return timeB - timeA;
  });
};

export const getAllVehicles = async (): Promise<Vehicle[]> => {
  const vehiclesRef = collection(db, 'vehicles');
  const snap = await getDocs(vehiclesRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Vehicle);
};

export const getPublicVehicles = async (): Promise<Vehicle[]> => {
  const vehiclesRef = collection(db, 'vehicles');
  const q = query(vehiclesRef, where('isPublic', '==', true));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Vehicle);
};

export const getVehicleById = async (vehicleId: string): Promise<Vehicle | null> => {
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const vehicleSnap = await getDoc(vehicleRef);
  
  if (vehicleSnap.exists()) {
    return { id: vehicleSnap.id, ...vehicleSnap.data() } as Vehicle;
  }
  return null;
};

export const searchVehicles = async (searchQuery: string): Promise<Vehicle[]> => {
  const vehiclesRef = collection(db, 'vehicles');
  const q1 = query(
    vehiclesRef,
    where('name', '>=', searchQuery),
    where('name', '<=', searchQuery + '\uf8ff')
  );
  
  const lowerQuery = searchQuery.toLowerCase();
  const q2 = query(
    vehiclesRef,
    where('name', '>=', lowerQuery),
    where('name', '<=', lowerQuery + '\uf8ff')
  );

  const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
  
  const results1 = snap1.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Vehicle);
  const results2 = snap2.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Vehicle);
  
  const allResults = [...results1, ...results2];
  const uniqueMap = new Map();
  allResults.forEach(v => {
    if (v.isPublic && v.name && v.name.trim() !== '') {
      uniqueMap.set(v.id, v);
    }
  });
  
  return Array.from(uniqueMap.values());
};

export const recalculateVehicleStats = async (vehicleId: string) => {
  const maintenanceRef = collection(db, 'maintenance_logs');
  const fuelRef = collection(db, 'fuel_logs');
  
  const mQ = query(maintenanceRef, where('vehicleId', '==', vehicleId));
  const fQ = query(fuelRef, where('vehicleId', '==', vehicleId));
  
  const [mSnap, fSnap] = await Promise.all([getDocs(mQ), getDocs(fQ)]);
  
  let minOdo = Infinity;
  let maxOdo = -Infinity;
  let minFuelOdo = Infinity;
  let maxFuelOdo = -Infinity;
  let totalMaintenanceCost = 0;
  let totalFuelCost = 0;
  let totalFuelVolume = 0;
  let firstLogVolume = 0;
  
  mSnap.forEach(docSnap => {
    const data = docSnap.data();
    if (data.mileage) {
      if (data.mileage < minOdo) minOdo = data.mileage;
      if (data.mileage > maxOdo) maxOdo = data.mileage;
    }
    if (data.cost) totalMaintenanceCost += data.cost;
  });
  
  fSnap.forEach(docSnap => {
    const data = docSnap.data();
    if (data.odometer) {
      if (data.odometer < minOdo) minOdo = data.odometer;
      if (data.odometer > maxOdo) maxOdo = data.odometer;
      
      if (data.odometer < minFuelOdo) {
        minFuelOdo = data.odometer;
        firstLogVolume = data.volume || 0;
      }
      if (data.odometer > maxFuelOdo) maxFuelOdo = data.odometer;
    }
    if (data.cost) totalFuelCost += data.cost;
    if (data.volume) totalFuelVolume += data.volume;
  });
  
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const vehicleSnap = await getDoc(vehicleRef);
  if (!vehicleSnap.exists()) return;
  const vehicleData = vehicleSnap.data() as Vehicle;
  
  if (vehicleData.initialOdometer !== undefined && vehicleData.initialOdometer < minOdo) {
    minOdo = vehicleData.initialOdometer;
  }
  
  let distanceDriven = 0;
  if (minOdo !== Infinity && maxOdo !== -Infinity && maxOdo > minOdo) {
    distanceDriven = maxOdo - minOdo;
  }
  
  let fuelDistance = 0;
  if (minFuelOdo !== Infinity && maxFuelOdo !== -Infinity && maxFuelOdo > minFuelOdo) {
    fuelDistance = maxFuelOdo - minFuelOdo;
  }
  
  const updates: Partial<Vehicle> = {};
  
  if (distanceDriven > 0) {
    updates.costPerMile = (totalMaintenanceCost + totalFuelCost) / distanceDriven;
  } else {
    updates.costPerMile = 0;
  }

  if (fSnap.size >= 2 && fuelDistance > 0) {
    const consumedVolume = totalFuelVolume - firstLogVolume;
    if (consumedVolume > 0) {
      updates.averageMpg = fuelDistance / consumedVolume;
    } else {
      updates.averageMpg = 0;
    }
  } else {
    updates.averageMpg = 0;
  }
  
  await updateDoc(vehicleRef, updates);
};
