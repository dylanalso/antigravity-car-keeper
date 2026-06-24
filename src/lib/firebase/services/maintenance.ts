import { collection, doc, getDocs, query, where, addDoc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { db } from '../config';
import { recalculateVehicleStats, Vehicle } from './vehicle';
import { createFeedPost } from './feed';

export interface MaintenanceLog {
  id?: string;
  vehicleId: string;
  serviceType: string;
  date: string; // YYYY-MM-DD
  mileage: number;
  cost: number;
  description: string;
  createdAt: string;
  photoUrls?: string[];
}

export const addMaintenanceLog = async (vehicleId: string, logData: Omit<MaintenanceLog, 'id' | 'vehicleId' | 'createdAt'>) => {
  const logsRef = collection(db, 'maintenance_logs');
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
        type: 'MAINTENANCE_ADDED',
        vehicleId: vehicleId,
        vehicleName: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        referenceId: docRef.id,
        details: {
          title: logData.serviceType,
          description: logData.description,
          cost: logData.cost
        }
      });
    }
  }

  return { id: docRef.id, ...newLog } as MaintenanceLog;
};

export const getMaintenanceLogsByVehicle = async (vehicleId: string): Promise<MaintenanceLog[]> => {
  const logsRef = collection(db, 'maintenance_logs');
  const q = query(
    logsRef, 
    where('vehicleId', '==', vehicleId)
    // Firestore requires a composite index to use orderBy with where on different fields. 
    // We will sort in the client for now to avoid requiring the user to create a composite index.
  );
  
  const querySnapshot = await getDocs(q);
  const logs = querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as MaintenanceLog[];
  
  // Sort descending by date
  return logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

export const updateMaintenanceLog = async (logId: string, vehicleId: string, logData: Partial<Omit<MaintenanceLog, 'id' | 'vehicleId' | 'createdAt'>>) => {
  const logRef = doc(db, 'maintenance_logs', logId);
  await updateDoc(logRef, logData);
  await recalculateVehicleStats(vehicleId);
};

export const deleteMaintenanceLog = async (logId: string, vehicleId: string) => {
  const logRef = doc(db, 'maintenance_logs', logId);
  await deleteDoc(logRef);
  await recalculateVehicleStats(vehicleId);
};

export const deleteLogsForVehicle = async (vehicleId: string) => {
  const logsRef = collection(db, 'maintenance_logs');
  const q = query(logsRef, where('vehicleId', '==', vehicleId));
  const querySnapshot = await getDocs(q);
  
  const deletePromises = querySnapshot.docs.map(logDoc => deleteDoc(doc(db, 'maintenance_logs', logDoc.id)));
  await Promise.all(deletePromises);
};
