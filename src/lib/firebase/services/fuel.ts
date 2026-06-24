import { collection, doc, getDocs, query, where, addDoc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { db } from '../config';
import { recalculateVehicleStats, Vehicle } from './vehicle';
import { createFeedPost } from './feed';

export interface FuelLog {
  id?: string;
  vehicleId: string;
  date: string; // YYYY-MM-DD
  volume: number; // Gallons or Liters
  cost: number;
  odometer: number;
  notes?: string;
  createdAt: string; // ISO String
}

export const getFuelLogsByVehicle = async (vehicleId: string): Promise<FuelLog[]> => {
  const logsRef = collection(db, 'fuel_logs');
  const q = query(logsRef, where('vehicleId', '==', vehicleId));
  const snap = await getDocs(q);
  
  const logs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as FuelLog);
  // Sort by date descending
  return logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

export const addFuelLog = async (vehicleId: string, logData: Omit<FuelLog, 'id' | 'vehicleId' | 'createdAt'>) => {
  const logsRef = collection(db, 'fuel_logs');
  const newLog = {
    ...logData,
    vehicleId,
    createdAt: new Date().toISOString()
  };
  const docRef = await addDoc(logsRef, newLog);
  await recalculateVehicleStats(vehicleId);
  
  // Create feed post if vehicle is public
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const vehicleSnap = await getDoc(vehicleRef);
  if (vehicleSnap.exists()) {
    const vehicle = vehicleSnap.data() as Vehicle;
    if (vehicle.isPublic) {
      await createFeedPost({
        ownerUid: vehicle.ownerUid,
        type: 'FUEL_ADDED',
        vehicleId: vehicleId,
        vehicleName: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        referenceId: docRef.id,
        details: {
          cost: logData.cost,
          volume: logData.volume
        }
      });
    }
  }

  return { id: docRef.id, ...newLog } as FuelLog;
};

export const updateFuelLog = async (logId: string, vehicleId: string, logData: Partial<Omit<FuelLog, 'id' | 'vehicleId' | 'createdAt'>>) => {
  const logRef = doc(db, 'fuel_logs', logId);
  await updateDoc(logRef, logData);
  await recalculateVehicleStats(vehicleId);
};

export const deleteFuelLog = async (logId: string, vehicleId: string) => {
  const logRef = doc(db, 'fuel_logs', logId);
  await deleteDoc(logRef);
  await recalculateVehicleStats(vehicleId);
};

export const deleteFuelLogsForVehicle = async (vehicleId: string) => {
  const logsRef = collection(db, 'fuel_logs');
  const q = query(logsRef, where('vehicleId', '==', vehicleId));
  const snap = await getDocs(q);
  
  const deletePromises = snap.docs.map(docSnap => deleteDoc(doc(db, 'fuel_logs', docSnap.id)));
  await Promise.all(deletePromises);
};
