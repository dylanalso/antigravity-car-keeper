"use client";

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getVehicleById, updateVehicle, deleteVehicle, Vehicle } from '@/lib/firebase/services/vehicle';
import { getMaintenanceLogsByVehicle, addMaintenanceLog, updateMaintenanceLog, deleteMaintenanceLog, deleteLogsForVehicle, MaintenanceLog } from '@/lib/firebase/services/maintenance';
import { getFuelLogsByVehicle, addFuelLog, updateFuelLog, deleteFuelLog, deleteFuelLogsForVehicle, FuelLog } from '@/lib/firebase/services/fuel';
import { getTodosByVehicle, addTodo, updateTodo, deleteTodo, deleteTodosForVehicle, Todo } from '@/lib/firebase/services/todo';
import { getUserProfile, getUserByUsername } from '@/lib/firebase/services/user';
import { uploadFile } from '@/lib/firebase/services/storage';
import Link from 'next/link';
import { use } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'react-qr-code';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

export default function VehicleDetailPage({ params }: { params: Promise<{ vehicleId: string }> }) {
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'maintenance' | 'fuel' | 'todos'>('maintenance');
  const [measurementSystem, setMeasurementSystem] = useState<'imperial' | 'metric'>('imperial');
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodoTask, setNewTodoTask] = useState('');
  const [addingTodo, setAddingTodo] = useState(false);
  
  const resolvedParams = use(params);
  const vehicleId = resolvedParams.vehicleId;

  const [isAdding, setIsAdding] = useState(false);
  const [addingLog, setAddingLog] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [activeLogMenu, setActiveLogMenu] = useState<string | null>(null);
  const [editLogForm, setEditLogForm] = useState<Partial<MaintenanceLog>>({});
  const [updatingLog, setUpdatingLog] = useState(false);
  const [newLog, setNewLog] = useState<{
    serviceType: string;
    date: string;
    mileage: number | string;
    cost: number | string;
    description: string;
  }>({
    serviceType: '',
    date: new Date().toISOString().split('T')[0],
    mileage: '',
    cost: '',
    description: ''
  });

  const [isAddingFuel, setIsAddingFuel] = useState(false);
  const [addingFuelLog, setAddingFuelLog] = useState(false);
  const [editingFuelLogId, setEditingFuelLogId] = useState<string | null>(null);
  const [activeFuelLogMenu, setActiveFuelLogMenu] = useState<string | null>(null);
  const [editFuelLogForm, setEditFuelLogForm] = useState<Partial<FuelLog>>({});
  const [updatingFuelLog, setUpdatingFuelLog] = useState(false);
  const [newFuelLog, setNewFuelLog] = useState<{
    date: string;
    odometer: number | string;
    cost: number | string;
    volume: number | string;
    notes: string;
  }>({
    date: new Date().toISOString().split('T')[0],
    odometer: '',
    cost: '',
    volume: '',
    notes: ''
  });

  const [isEditing, setIsEditing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Vehicle>>({});
  const [showAdvancedEdit, setShowAdvancedEdit] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [logPhotos, setLogPhotos] = useState<File[]>([]);
  const [showQrModal, setShowQrModal] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  
  // Access Management State
  const [shareUsername, setShareUsername] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const [transferUsername, setTransferUsername] = useState('');
  const [transferVin, setTransferVin] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [showOwnershipSettings, setShowOwnershipSettings] = useState(false);

  const router = useRouter();

  useEffect(() => {
    if (!authLoading) {
      fetchData();
    }
  }, [authLoading, vehicleId]);

  const fetchData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const vData = await getVehicleById(vehicleId);
      
      // Enforce frontend visibility check
      const isOwnerOrShared = user?.uid && (vData?.ownerUid === user.uid || vData?.sharedWith?.includes(user.uid));
      if (vData && !vData.isPublic && !isOwnerOrShared) {
        setFetchError('private');
        setVehicle(null);
      } else if (vData) {
        setVehicle(vData);
        
        // Fetch logs separately so permissions errors don't block the vehicle from displaying
        try {
          const [lData, fData, tData] = await Promise.all([
            getMaintenanceLogsByVehicle(vehicleId),
            getFuelLogsByVehicle(vehicleId),
            user ? getTodosByVehicle(vehicleId) : Promise.resolve([])
          ]);
          setLogs(lData);
          setFuelLogs(fData);
          setTodos(tData);
        } catch (logError) {
          console.error("Error fetching logs (possibly due to permissions):", logError);
        }
      }
      
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile?.measurementSystem) setMeasurementSystem(profile.measurementSystem);
      }
    } catch (error: any) {
      console.error("Error fetching vehicle data:", error);
      if (error?.code === 'permission-denied') {
        setFetchError('private');
      } else {
        setFetchError('error');
      }
    }
    setLoading(false);
  };

  // Re-fetch vehicle to get updated stats
  const refreshVehicleStats = async () => {
    if (!vehicleId) return;
    const vData = await getVehicleById(vehicleId);
    if (vData) setVehicle(vData);
  };

  const downloadSvg = (id: string, filename: string) => {
    const svgDiv = document.getElementById(id);
    if (!svgDiv) return;
    const svg = svgDiv.querySelector('svg');
    if (!svg) return;
    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(svg);
    if (!svgString.includes('xmlns=')) {
      svgString = svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleEditClick = () => {
    if (vehicle) {
      setEditForm({ ...vehicle });
      setProfilePhoto(null);
      setIsEditing(true);
    }
  };

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoTask.trim() || addingTodo) return;
    setAddingTodo(true);
    try {
      const newTodo = await addTodo(vehicleId, newTodoTask.trim());
      setTodos([newTodo, ...todos]);
      setNewTodoTask('');
    } catch (error) {
      console.error("Error adding todo:", error);
    }
    setAddingTodo(false);
  };

  const handleToggleTodo = async (todo: Todo) => {
    const updatedStatus = !todo.isCompleted;
    setTodos(todos.map(t => t.id === todo.id ? { ...t, isCompleted: updatedStatus } : t));
    try {
      await updateTodo(todo.id!, { isCompleted: updatedStatus });
    } catch (error) {
      console.error("Error updating todo:", error);
      // Revert on error
      setTodos(todos.map(t => t.id === todo.id ? { ...t, isCompleted: !updatedStatus } : t));
    }
  };

  const handleDeleteTodo = async (id: string) => {
    if (!confirm("Are you sure you want to delete this task?")) return;
    try {
      await deleteTodo(id);
      setTodos(todos.filter(t => t.id !== id));
    } catch (error) {
      console.error("Error deleting todo:", error);
    }
  };

  const handleUpdateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle) return;
    
    setUpdating(true);
    try {
      if (profilePhoto) {
        const photoUrl = await uploadFile(`vehicles/${vehicleId}/profile`, profilePhoto);
        editForm.photoUrl = photoUrl;
      }
      await updateVehicle(vehicleId, editForm);
      setVehicle({ ...vehicle, ...editForm } as Vehicle);
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating vehicle:", error);
      alert("Failed to update vehicle details.");
    }
    setUpdating(false);
  };

  const handleDeleteVehicle = async () => {
    if (!confirm("Are you sure you want to delete this vehicle and all its maintenance logs? This cannot be undone.")) return;
    setIsDeleting(true);
    try {
      await deleteLogsForVehicle(vehicleId);
      await deleteFuelLogsForVehicle(vehicleId);
      await deleteTodosForVehicle(vehicleId);
      await deleteVehicle(vehicleId);
      router.push('/garage');
    } catch (error) {
      console.error("Error deleting vehicle:", error);
      alert("Failed to delete vehicle.");
      setIsDeleting(false);
    }
  };

  const handleShareVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle || !shareUsername.trim()) return;
    setIsSharing(true);
    try {
      const targetUser = await getUserByUsername(shareUsername.trim());
      if (!targetUser) {
        alert("User not found. Please check the username.");
        setIsSharing(false);
        return;
      }
      if (targetUser.uid === user?.uid) {
        alert("You cannot share a vehicle with yourself.");
        setIsSharing(false);
        return;
      }
      if (vehicle.sharedWith?.includes(targetUser.uid)) {
        alert("Vehicle is already shared with this user.");
        setIsSharing(false);
        return;
      }
      const newSharedWith = [...(vehicle.sharedWith || []), targetUser.uid];
      await updateVehicle(vehicleId, { sharedWith: newSharedWith });
      setVehicle({ ...vehicle, sharedWith: newSharedWith });
      setShareUsername('');
      alert(`Vehicle successfully shared with @${targetUser.username || targetUser.displayName}!`);
    } catch (error) {
      console.error("Error sharing vehicle:", error);
      alert("Failed to share vehicle.");
    }
    setIsSharing(false);
  };

  const handleRevokeAccess = async (uidToRevoke: string) => {
    if (!vehicle || !vehicle.sharedWith) return;
    if (!confirm("Are you sure you want to revoke access for this user?")) return;
    try {
      const newSharedWith = vehicle.sharedWith.filter(uid => uid !== uidToRevoke);
      await updateVehicle(vehicleId, { sharedWith: newSharedWith });
      setVehicle({ ...vehicle, sharedWith: newSharedWith });
    } catch (error) {
      console.error("Error revoking access:", error);
      alert("Failed to revoke access.");
    }
  };

  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle || !transferUsername.trim()) return;
    if (vehicle.vin && transferVin.trim() !== vehicle.vin) {
      alert("The entered VIN does not match. Transfer cancelled.");
      return;
    }
    setIsTransferring(true);
    try {
      const targetUser = await getUserByUsername(transferUsername.trim());
      if (!targetUser) {
        alert("User not found. Please check the username.");
        setIsTransferring(false);
        return;
      }
      if (targetUser.uid === user?.uid) {
        alert("You cannot transfer a vehicle to yourself.");
        setIsTransferring(false);
        return;
      }
      
      const confirmMsg = `Are you absolutely sure you want to transfer ownership to @${targetUser.username || targetUser.displayName}? You will lose access to this vehicle unless they share it back with you.`;
      if (!confirm(confirmMsg)) {
        setIsTransferring(false);
        return;
      }
      
      let newSharedWith = vehicle.sharedWith || [];
      if (newSharedWith.includes(targetUser.uid)) {
        newSharedWith = newSharedWith.filter(uid => uid !== targetUser.uid);
      }
      
      await updateVehicle(vehicleId, { 
        ownerUid: targetUser.uid,
        sharedWith: newSharedWith 
      });
      router.push('/garage');
    } catch (error) {
      console.error("Error transferring vehicle:", error);
      alert("Failed to transfer vehicle.");
      setIsTransferring(false);
    }
  };

  const handleEditLogClick = (log: MaintenanceLog) => {
    setEditingLogId(log.id || null);
    setEditLogForm({ ...log });
  };

  const handleUpdateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLogId) return;
    
    setUpdatingLog(true);
    try {
      await updateMaintenanceLog(editingLogId, vehicleId, editLogForm);
      const updatedLogs = logs.map(l => l.id === editingLogId ? { ...l, ...editLogForm } as MaintenanceLog : l);
      updatedLogs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setLogs(updatedLogs);
      setEditingLogId(null);
      await refreshVehicleStats();
    } catch (error) {
      console.error("Error updating log:", error);
      alert("Failed to update log.");
    }
    setUpdatingLog(false);
  };

  const handleDeleteLog = async (logId: string) => {
    if (!confirm("Are you sure you want to delete this log?")) return;
    try {
      await deleteMaintenanceLog(logId, vehicleId);
      setLogs(logs.filter(l => l.id !== logId));
      await refreshVehicleStats();
    } catch (error) {
      console.error("Error deleting log:", error);
      alert("Failed to delete log.");
    }
  };

  const handleEditFuelLogClick = (log: FuelLog) => {
    setEditingFuelLogId(log.id || null);
    setEditFuelLogForm({ ...log });
  };

  const handleUpdateFuelLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFuelLogId) return;
    
    setUpdatingFuelLog(true);
    try {
      await updateFuelLog(editingFuelLogId, vehicleId, editFuelLogForm);
      const updatedLogs = fuelLogs.map(l => l.id === editingFuelLogId ? { ...l, ...editFuelLogForm } as FuelLog : l);
      updatedLogs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setFuelLogs(updatedLogs);
      setEditingFuelLogId(null);
      await refreshVehicleStats();
    } catch (error) {
      console.error("Error updating fuel log:", error);
      alert("Failed to update fuel log.");
    }
    setUpdatingFuelLog(false);
  };

  const handleDeleteFuelLog = async (logId: string) => {
    if (!confirm("Are you sure you want to delete this fuel log?")) return;
    try {
      await deleteFuelLog(logId, vehicleId);
      setFuelLogs(fuelLogs.filter(l => l.id !== logId));
      await refreshVehicleStats();
    } catch (error) {
      console.error("Error deleting fuel log:", error);
      alert("Failed to delete fuel log.");
    }
  };

  const handleAddFuelLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !vehicle) return;
    
    setAddingFuelLog(true);
    try {
      const fuelLogData = {
        ...newFuelLog,
        odometer: Number(newFuelLog.odometer) || 0,
        cost: Number(newFuelLog.cost) || 0,
        volume: Number(newFuelLog.volume) || 0,
      };
      const addedLog = await addFuelLog(vehicleId, fuelLogData as any);
      
      const updatedLogs = [addedLog, ...fuelLogs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setFuelLogs(updatedLogs);
      await refreshVehicleStats();
      
      setNewFuelLog({
        date: new Date().toISOString().split('T')[0],
        odometer: '',
        cost: '',
        volume: '',
        notes: ''
      });
      setIsAddingFuel(false);
    } catch (error) {
      console.error("Error adding fuel log:", error);
      alert("Failed to add fuel log.");
    }
    setAddingFuelLog(false);
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !vehicle) return;
    
    setAddingLog(true);
    try {
      let photoUrls: string[] = [];
      if (logPhotos.length > 0) {
        const uploadPromises = logPhotos.map((file, index) => 
          uploadFile(`vehicles/${vehicleId}/logs/${Date.now()}_${index}`, file)
        );
        photoUrls = await Promise.all(uploadPromises);
      }

      const logData = {
        ...newLog,
        mileage: Number(newLog.mileage) || 0,
        cost: Number(newLog.cost) || 0,
        photoUrls
      };
      
      const addedLog = await addMaintenanceLog(vehicleId, logData);
      const id = addedLog.id;
      // Add to local state and re-sort
      const updatedLogs = [...logs, { id, ...logData } as MaintenanceLog];
      updatedLogs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      setLogs(updatedLogs);
      setIsAdding(false);
      setLogPhotos([]);
      setNewLog({ ...newLog, serviceType: '', description: '', cost: '', mileage: '' }); // reset form
    } catch (error) {
      console.error("Error adding log:", error);
      alert("Failed to add log.");
    }
    setAddingLog(false);
  };

  if (authLoading || loading) {
    return <div className="flex-center" style={{ marginTop: 'var(--space-12)' }}><p>Loading...</p></div>;
  }

  if (fetchError === 'private') {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column', textAlign: 'center', gap: 'var(--space-4)' }}>
        <h2>This vehicle profile is private.</h2>
        {!user && (
          <div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>Sign in to view your own vehicles or shared profiles.</p>
            <button className="btn-primary" onClick={signInWithGoogle}>Sign In / Create Account</button>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 'var(--space-2)' }}>By creating an account you agree to our terms of service</p>
          </div>
        )}
        <Link href="/"><button className="btn-secondary" style={{ marginTop: 'var(--space-4)' }}>Back Home</button></Link>
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="flex-center" style={{ marginTop: 'var(--space-12)', flexDirection: 'column' }}>
        <h2>Vehicle Not Found</h2>
        <Link href="/"><button className="btn-secondary" style={{ marginTop: 'var(--space-4)' }}>Back Home</button></Link>
      </div>
    );
  }

  const isPrimaryOwner = user?.uid === vehicle.ownerUid;
  const isOwner = isPrimaryOwner || (user?.uid && vehicle.sharedWith?.includes(user.uid));

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: 'var(--space-6) 0' }}>
      {!user && vehicle.isPublic && (
        <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-6)', background: 'var(--accent-gradient)', color: 'white', textAlign: 'center', padding: 'var(--space-6)', border: 'none' }}>
          <h2 style={{ color: 'white', marginBottom: 'var(--space-2)' }}>Join Car Keeper!</h2>
          <p style={{ color: 'rgba(255,255,255,0.9)', marginBottom: 'var(--space-4)', maxWidth: '600px', margin: '0 auto var(--space-4) auto' }}>
            You are viewing a public vehicle profile. Create a free account to track your own vehicles, save maintenance records, and share your build with friends.
          </p>
          <button className="btn-secondary" onClick={signInWithGoogle} style={{ background: 'white', color: 'var(--accent-primary)', border: 'none', fontWeight: 600, padding: 'var(--space-3) var(--space-6)' }}>
            Create Free Account
          </button>
          <p style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.7)', marginTop: 'var(--space-3)' }}>By creating an account you agree to our terms of service</p>
        </div>
      )}

      <Link href="/garage" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-4)', color: 'var(--text-secondary)', fontWeight: 500, transition: 'color 0.2s ease' }} title="Back to Garage">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        <span>Back</span>
      </Link>

      <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-8)' }}>
        {isEditing ? (
          <form onSubmit={handleUpdateVehicle}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Nickname / Name (Optional)</label>
                <input type="text" className="input-field" placeholder='e.g. "The Daily"' value={editForm.name || ''} onChange={e => setEditForm({...editForm, name: e.target.value})} />
              </div>
              <div>
                <label className="input-label">Update Profile Picture</label>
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
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Year</label>
                <input type="number" required className="input-field" value={editForm.year} onChange={e => setEditForm({...editForm, year: parseInt(e.target.value) || new Date().getFullYear()})} />
              </div>
              <div>
                <label className="input-label">Make</label>
                <input type="text" required className="input-field" value={editForm.make} onChange={e => setEditForm({...editForm, make: e.target.value})} />
              </div>
              <div>
                <label className="input-label">Model</label>
                <input type="text" required className="input-field" value={editForm.model} onChange={e => setEditForm({...editForm, model: e.target.value})} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Transmission</label>
                <select className="input-field" value={editForm.transmission} onChange={e => setEditForm({...editForm, transmission: e.target.value as any})}>
                  <option value="Automatic">Automatic</option>
                  <option value="Manual">Manual</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginTop: '28px' }}>
                <input type="checkbox" id="isPublic" checked={editForm.isPublic} onChange={e => setEditForm({...editForm, isPublic: e.target.checked})} style={{ width: '20px', height: '20px' }} />
                <label htmlFor="isPublic" style={{ fontWeight: 500 }}>Public Profile</label>
              </div>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label className="input-label">Vehicle Story</label>
              <textarea className="input-field" rows={4} value={editForm.specs || ''} onChange={e => setEditForm({...editForm, specs: e.target.value})} />
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <button type="button" className="btn-secondary" onClick={() => setShowAdvancedEdit(!showAdvancedEdit)} style={{ width: '100%' }}>
                {showAdvancedEdit ? 'Hide Advanced Details' : 'Advanced Details'}
              </button>
            </div>

            {showAdvancedEdit && (
              <div className="animate-fade-in" style={{ padding: 'var(--space-4)', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-4)' }}>
                <h3 style={{ marginBottom: 'var(--space-4)' }}>Advanced Details</h3>
                
                <h4 style={{ marginBottom: 'var(--space-2)' }}>Basic Info</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">VIN</label>
                    <input type="text" className="input-field" value={editForm.vin || ''} onChange={e => setEditForm({...editForm, vin: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">License Plate</label>
                    <input type="text" className="input-field" value={editForm.licensePlate || ''} onChange={e => setEditForm({...editForm, licensePlate: e.target.value})} />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="input-label">Initial Odometer (Optional, establishes baseline)</label>
                    <input type="number" className="input-field" value={editForm.initialOdometer || ''} onChange={e => setEditForm({...editForm, initialOdometer: parseInt(e.target.value)})} />
                  </div>
                </div>

                <h4 style={{ marginBottom: 'var(--space-2)' }}>Engine & Powertrain</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Engine Variant</label>
                    <input type="text" className="input-field" value={editForm.engineVariant || ''} onChange={e => setEditForm({...editForm, engineVariant: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Transmission Model</label>
                    <input type="text" className="input-field" value={editForm.transmissionModel || ''} onChange={e => setEditForm({...editForm, transmissionModel: e.target.value})} />
                  </div>
                </div>

                <h4 style={{ marginBottom: 'var(--space-2)' }}>Fluids & Capacities</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Oil Type & Capacity</label>
                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                      <input type="text" className="input-field" placeholder="Type" value={editForm.oilType || ''} onChange={e => setEditForm({...editForm, oilType: e.target.value})} />
                      <input type="text" className="input-field" placeholder="Capacity" value={editForm.oilCapacity || ''} onChange={e => setEditForm({...editForm, oilCapacity: e.target.value})} />
                    </div>
                  </div>
                  <div>
                    <label className="input-label">Coolant Capacity</label>
                    <input type="text" className="input-field" value={editForm.coolantCapacity || ''} onChange={e => setEditForm({...editForm, coolantCapacity: e.target.value})} />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="input-label">Power Steering Fluid Type & Capacity</label>
                    <input type="text" className="input-field" value={editForm.powerSteeringFluid || ''} onChange={e => setEditForm({...editForm, powerSteeringFluid: e.target.value})} />
                  </div>
                </div>

                <h4 style={{ marginBottom: 'var(--space-2)' }}>Consumables & Parts</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Oil Filter Part #</label>
                    <input type="text" className="input-field" value={editForm.oilFilterPart || ''} onChange={e => setEditForm({...editForm, oilFilterPart: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Tire Sizes</label>
                    <input type="text" className="input-field" value={editForm.tireSizes || ''} onChange={e => setEditForm({...editForm, tireSizes: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Brake Pads Part #</label>
                    <input type="text" className="input-field" value={editForm.brakePadsPart || ''} onChange={e => setEditForm({...editForm, brakePadsPart: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Spark Plug Part #</label>
                    <input type="text" className="input-field" value={editForm.sparkPlugPart || ''} onChange={e => setEditForm({...editForm, sparkPlugPart: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Battery Group Size</label>
                    <input type="text" className="input-field" value={editForm.batteryGroupSize || ''} onChange={e => setEditForm({...editForm, batteryGroupSize: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Windshield Wiper Sizes</label>
                    <input type="text" className="input-field" value={editForm.wiperSizes || ''} onChange={e => setEditForm({...editForm, wiperSizes: e.target.value})} />
                  </div>
                </div>
              </div>
            )}

            <div className="flex-between">
              <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                <button type="submit" className="btn-primary" disabled={updating}>
                  {updating ? 'Saving...' : 'Save Changes'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setIsEditing(false)} disabled={updating}>
                  Cancel
                </button>
              </div>
              {isPrimaryOwner && (
                <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                  <button type="button" onClick={() => setShowOwnershipSettings(!showOwnershipSettings)} disabled={isDeleting || updating} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: '0.875rem', background: 'transparent', border: '1px solid var(--text-secondary)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
                    {showOwnershipSettings ? 'Hide Ownership' : 'Ownership'}
                  </button>
                  <button type="button" onClick={handleDeleteVehicle} disabled={isDeleting || updating} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: '0.875rem', background: 'transparent', border: '1px solid var(--danger)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
                    {isDeleting ? 'Deleting...' : 'Delete Vehicle'}
                  </button>
                </div>
              )}
            </div>

            {isPrimaryOwner && showOwnershipSettings && (
              <div className="animate-fade-in" style={{ padding: 'var(--space-4)', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-lg)', marginTop: 'var(--space-8)' }}>
                <h3 style={{ marginBottom: 'var(--space-4)' }}>Manage Access</h3>
                
                <div style={{ marginBottom: 'var(--space-6)' }}>
                  <h4 style={{ marginBottom: 'var(--space-2)', fontSize: '1rem' }}>Share Vehicle</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 'var(--space-2)' }}>Co-owners can add logs and edit details, but cannot delete or transfer the vehicle.</p>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <input type="text" className="input-field" placeholder="Enter exact username" value={shareUsername} onChange={e => setShareUsername(e.target.value)} style={{ maxWidth: '300px' }} />
                    <button type="button" className="btn-secondary" onClick={handleShareVehicle} disabled={isSharing || !shareUsername.trim()}>
                      {isSharing ? 'Sharing...' : 'Share'}
                    </button>
                  </div>
                  {vehicle.sharedWith && vehicle.sharedWith.length > 0 && (
                    <div style={{ marginTop: 'var(--space-4)' }}>
                      <p style={{ fontSize: '0.875rem', fontWeight: 500, marginBottom: 'var(--space-2)' }}>Currently shared with:</p>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                        {vehicle.sharedWith.map(uid => (
                          <li key={uid} className="flex-between" style={{ background: 'var(--bg-primary)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-md)', maxWidth: '400px' }}>
                            <span style={{ fontSize: '0.875rem' }}>User ID: {uid.substring(0, 8)}...</span>
                            <button type="button" onClick={() => handleRevokeAccess(uid)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '0.75rem', padding: 'var(--space-1)' }}>Revoke</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 'var(--space-6)' }}>
                  <h4 style={{ marginBottom: 'var(--space-2)', fontSize: '1rem', color: 'var(--danger)' }}>Transfer Ownership</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 'var(--space-2)' }}>Permanently transfer this vehicle to another user. You will lose access immediately.</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', maxWidth: '300px' }}>
                    <input type="text" className="input-field" placeholder="Enter recipient's username" value={transferUsername} onChange={e => setTransferUsername(e.target.value)} />
                    <input type="text" className="input-field" placeholder="Enter vehicle VIN to confirm" value={transferVin} onChange={e => setTransferVin(e.target.value)} />
                    <button type="button" className="btn-primary" onClick={handleTransferOwnership} disabled={isTransferring || !transferUsername.trim() || !transferVin.trim()} style={{ background: 'var(--danger)', borderColor: 'var(--danger)' }}>
                      {isTransferring ? 'Transferring...' : 'Transfer Vehicle'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>
        ) : (
          <>
            {vehicle.photoUrl && (
              <div style={{ width: '100%', height: '300px', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: 'var(--space-6)' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src={vehicle.photoUrl} 
                  alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in' }} 
                  onClick={() => setPreviewImageUrl(vehicle.photoUrl!)}
                />
              </div>
            )}
            <div className="flex-between" style={{ alignItems: 'flex-start', marginBottom: 'var(--space-2)' }}>
              <div>
                <h1 style={{ margin: 0 }}>
                  {vehicle.name || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                </h1>
                {vehicle.name && <p style={{ margin: 0, marginTop: 'var(--space-1)', fontSize: '1.1rem', color: 'var(--text-muted)' }}>{vehicle.year} {vehicle.make} {vehicle.model}</p>}
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button className="btn-secondary" onClick={() => setShowQrModal(true)} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="5" height="5" rx="1" ry="1"></rect>
                    <rect x="16" y="3" width="5" height="5" rx="1" ry="1"></rect>
                    <rect x="3" y="16" width="5" height="5" rx="1" ry="1"></rect>
                    <path d="M21 16h-3a2 2 0 0 0-2 2v3"></path>
                    <path d="M21 21v.01"></path>
                    <path d="M12 7v3a2 2 0 0 1-2 2H7"></path>
                    <path d="M3 12h.01"></path>
                    <path d="M12 3h.01"></path>
                    <path d="M12 16v.01"></path>
                    <path d="M16 12h1"></path>
                    <path d="M21 12v.01"></path>
                    <path d="M12 21v-1"></path>
                  </svg>
                  <span className="hide-on-mobile">QR Code</span>
                </button>
                {isOwner && (
                  <button className="btn-secondary" onClick={handleEditClick} style={{ padding: 'var(--space-2) var(--space-4)', fontSize: '0.875rem' }}>
                    Edit Details
                  </button>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <span style={{ padding: 'var(--space-1) var(--space-3)', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-full)', fontSize: '0.875rem' }}>
                {vehicle.transmission}
              </span>
              {vehicle.isPublic && (
                 <span style={{ padding: 'var(--space-1) var(--space-3)', background: 'rgba(22, 163, 74, 0.1)', color: 'var(--success)', borderRadius: 'var(--radius-full)', fontSize: '0.875rem' }}>
                  Public Profile
                </span>
              )}
            </div>
            
            {vehicle.specs && (
              <div style={{ marginBottom: 'var(--space-6)' }}>
                <h3 style={{ marginBottom: 'var(--space-2)' }}>Vehicle Story</h3>
                <p style={{ whiteSpace: 'pre-wrap' }}>{vehicle.specs}</p>
              </div>
            )}

            {(vehicle.vin || vehicle.licensePlate || vehicle.engineVariant || vehicle.transmissionModel || vehicle.oilType || vehicle.oilCapacity || vehicle.coolantCapacity || vehicle.powerSteeringFluid || vehicle.oilFilterPart || vehicle.tireSizes || vehicle.brakePadsPart || vehicle.sparkPlugPart || vehicle.batteryGroupSize || vehicle.wiperSizes) && (
              <div style={{ marginBottom: 'var(--space-4)' }}>
                <h3 style={{ marginBottom: 'var(--space-4)', paddingBottom: 'var(--space-2)', borderBottom: '1px solid var(--border-color)' }}>Technical Specifications</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 'var(--space-4)' }}>
                  {vehicle.vin && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>VIN</span><br/><strong>{vehicle.vin}</strong></div>}
                  {vehicle.licensePlate && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>License Plate</span><br/><strong>{vehicle.licensePlate}</strong></div>}
                  {vehicle.engineVariant && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Engine Variant</span><br/><strong>{vehicle.engineVariant}</strong></div>}
                  {vehicle.transmissionModel && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Transmission Model</span><br/><strong>{vehicle.transmissionModel}</strong></div>}
                  {vehicle.oilType && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Oil Type</span><br/><strong>{vehicle.oilType}</strong></div>}
                  {vehicle.oilCapacity && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Oil Capacity</span><br/><strong>{vehicle.oilCapacity}</strong></div>}
                  {vehicle.coolantCapacity && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Coolant Capacity</span><br/><strong>{vehicle.coolantCapacity}</strong></div>}
                  {vehicle.powerSteeringFluid && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Power Steering Fluid</span><br/><strong>{vehicle.powerSteeringFluid}</strong></div>}
                  {vehicle.oilFilterPart && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Oil Filter Part #</span><br/><strong>{vehicle.oilFilterPart}</strong></div>}
                  {vehicle.tireSizes && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Tire Sizes</span><br/><strong>{vehicle.tireSizes}</strong></div>}
                  {vehicle.brakePadsPart && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Brake Pads Part #</span><br/><strong>{vehicle.brakePadsPart}</strong></div>}
                  {vehicle.sparkPlugPart && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Spark Plug Part #</span><br/><strong>{vehicle.sparkPlugPart}</strong></div>}
                  {vehicle.batteryGroupSize && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Battery Group Size</span><br/><strong>{vehicle.batteryGroupSize}</strong></div>}
                  {vehicle.wiperSizes && <div><span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Wiper Sizes</span><br/><strong>{vehicle.wiperSizes}</strong></div>}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-4)', borderBottom: '1px solid var(--border-color)', marginBottom: 'var(--space-6)', paddingBottom: 'var(--space-2)' }}>
        <button 
          onClick={() => setActiveTab('maintenance')}
          style={{ 
            background: 'none', border: 'none', cursor: 'pointer', padding: 'var(--space-2) 0', 
            fontWeight: activeTab === 'maintenance' ? 'bold' : 'normal',
            color: activeTab === 'maintenance' ? 'var(--text-primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'maintenance' ? '2px solid var(--accent-primary)' : '2px solid transparent'
          }}
        >
          Maintenance
        </button>
        <button 
          onClick={() => setActiveTab('fuel')}
          style={{ 
            background: 'none', border: 'none', cursor: 'pointer', padding: 'var(--space-2) 0', 
            fontWeight: activeTab === 'fuel' ? 'bold' : 'normal',
            color: activeTab === 'fuel' ? 'var(--text-primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'fuel' ? '2px solid var(--accent-primary)' : '2px solid transparent'
          }}
        >
          Fuel Logs
        </button>
        <button 
          onClick={() => setActiveTab('todos')}
          style={{ 
            background: 'none', border: 'none', cursor: 'pointer', padding: 'var(--space-2) 0', 
            fontWeight: activeTab === 'todos' ? 'bold' : 'normal',
            color: activeTab === 'todos' ? 'var(--text-primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'todos' ? '2px solid var(--accent-primary)' : '2px solid transparent'
          }}
        >
          To-Do List
        </button>
      </div>

      {activeTab === 'maintenance' && (
        <>
          <div className="flex-between" style={{ marginBottom: 'var(--space-6)' }}>
            <h2 style={{ fontSize: '1.25rem' }}>Maintenance Logs</h2>
            {isOwner && (
              <button className="btn-primary" onClick={() => setIsAdding(!isAdding)}>
                {isAdding ? 'Cancel' : 'Add Log'}
              </button>
            )}
          </div>

          {isAdding && isOwner && (
        <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-6)' }}>
          <form onSubmit={handleAddLog}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Date</label>
                <DatePicker selected={newLog.date ? new Date(newLog.date + 'T12:00:00') : null} onChange={(date: Date | null) => date && setNewLog({...newLog, date: date.toISOString().split('T')[0]})} required className="input-field" dateFormat="yyyy-MM-dd" />
              </div>
              <div>
                <label className="input-label">Service Type</label>
                <input type="text" required className="input-field" placeholder="e.g. Oil Change, New Tires" value={newLog.serviceType} onChange={e => setNewLog({...newLog, serviceType: e.target.value})} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div>
                <label className="input-label">Mileage</label>
                <input type="number" required className="input-field" value={newLog.mileage} onChange={e => setNewLog({...newLog, mileage: e.target.value})} />
              </div>
              <div>
                <label className="input-label">Cost ($)</label>
                <input type="number" step="0.01" className="input-field" value={newLog.cost} onChange={e => setNewLog({...newLog, cost: e.target.value})} />
              </div>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label className="input-label">Description / Notes</label>
              <textarea className="input-field" rows={3} value={newLog.description} onChange={e => setNewLog({...newLog, description: e.target.value})} />
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label className="input-label">Photos (Up to 3)</label>
              <input 
                type="file" 
                accept="image/*"
                multiple
                className="input-field" 
                onChange={e => {
                  if (e.target.files) {
                    const filesArray = Array.from(e.target.files).slice(0, 3);
                    setLogPhotos(filesArray);
                  }
                }}
                style={{ padding: '0.4rem' }}
              />
              {logPhotos.length > 0 && (
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: 'var(--space-1)' }}>
                  {logPhotos.length} file(s) selected
                </p>
              )}
            </div>

            <button type="submit" className="btn-primary" disabled={addingLog}>
              {addingLog ? 'Saving...' : 'Save Log'}
            </button>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {logs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No maintenance logs recorded yet.</p>
        ) : (
          logs.map(log => (
            <div key={log.id} className="glass-panel animate-fade-in" style={{ padding: 'var(--space-4)' }}>
              {editingLogId === log.id ? (
                <form onSubmit={handleUpdateLog}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                    <div>
                      <label className="input-label">Date</label>
                      <DatePicker selected={editLogForm.date ? new Date(editLogForm.date + 'T12:00:00') : null} onChange={(date: Date | null) => date && setEditLogForm({...editLogForm, date: date.toISOString().split('T')[0]})} required className="input-field" dateFormat="yyyy-MM-dd" />
                    </div>
                    <div>
                      <label className="input-label">Service Type</label>
                      <input type="text" required className="input-field" value={editLogForm.serviceType || ''} onChange={e => setEditLogForm({...editLogForm, serviceType: e.target.value})} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                    <div>
                      <label className="input-label">Mileage</label>
                      <input type="number" required className="input-field" value={editLogForm.mileage ?? ''} onChange={e => setEditLogForm({...editLogForm, mileage: e.target.value === '' ? '' : Number(e.target.value)} as any)} />
                    </div>
                    <div>
                      <label className="input-label">Cost ($)</label>
                      <input type="number" step="0.01" className="input-field" value={editLogForm.cost ?? ''} onChange={e => setEditLogForm({...editLogForm, cost: e.target.value === '' ? '' : Number(e.target.value)} as any)} />
                    </div>
                  </div>
                  <div style={{ marginBottom: 'var(--space-4)' }}>
                    <label className="input-label">Description / Notes</label>
                    <textarea className="input-field" rows={3} value={editLogForm.description || ''} onChange={e => setEditLogForm({...editLogForm, description: e.target.value})} />
                  </div>
                  <div className="flex-between">
                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                      <button type="submit" className="btn-primary" disabled={updatingLog}>{updatingLog ? 'Saving...' : 'Save'}</button>
                      <button type="button" className="btn-secondary" onClick={() => setEditingLogId(null)} disabled={updatingLog}>Cancel</button>
                    </div>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex-between" style={{ marginBottom: 'var(--space-2)' }}>
                    <h3 style={{ margin: 0, fontSize: '1.25rem' }}>{log.serviceType}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>{new Date(log.date + 'T12:00:00').toLocaleDateString()}</span>
                      {isOwner && (
                        <div style={{ position: 'relative' }}>
                          <button 
                            onClick={() => setActiveLogMenu(activeLogMenu === log.id ? null : log.id || null)} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1.25rem', padding: '0 var(--space-1)' }}
                          >
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="12" r="1"></circle>
                              <circle cx="12" cy="5" r="1"></circle>
                              <circle cx="12" cy="19" r="1"></circle>
                            </svg>
                          </button>
                          {activeLogMenu === log.id && (
                            <div className="glass-panel animate-fade-in" style={{ position: 'absolute', top: '100%', right: 0, padding: 'var(--space-2) 0', zIndex: 10, minWidth: '120px', boxShadow: 'var(--shadow-lg)' }}>
                              <button onClick={() => { handleEditLogClick(log); setActiveLogMenu(null); }} style={{ display: 'block', width: '100%', padding: 'var(--space-2) var(--space-4)', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '0.9rem' }}>Edit Log</button>
                              <button onClick={() => { log.id && handleDeleteLog(log.id); setActiveLogMenu(null); }} style={{ display: 'block', width: '100%', padding: 'var(--space-2) var(--space-4)', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--danger)', fontSize: '0.9rem' }}>Delete Log</button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-6)', marginBottom: 'var(--space-3)', fontSize: '0.875rem' }}>
                    <div><span style={{ color: 'var(--text-muted)' }}>Mileage:</span> {log.mileage.toLocaleString()} mi</div>
                    {log.cost > 0 && <div><span style={{ color: 'var(--text-muted)' }}>Cost:</span> ${log.cost.toFixed(2)}</div>}
                  </div>
                  {log.description && <p style={{ margin: 0, marginBottom: 'var(--space-3)', fontSize: '0.95rem' }}>{log.description}</p>}
                  
                  {log.photoUrls && log.photoUrls.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                      {log.photoUrls.map((url, i) => (
                        <div key={i} onClick={() => setPreviewImageUrl(url)} style={{ aspectRatio: '1', borderRadius: 'var(--radius-md)', overflow: 'hidden', cursor: 'zoom-in' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="Log photo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          ))
        )}
        </div>
        </>
      )}

      {activeTab === 'fuel' && (
        <>
          <div className="flex-between" style={{ marginBottom: 'var(--space-6)' }}>
            <h2 style={{ fontSize: '1.25rem' }}>Fuel Logs</h2>
            {isOwner && (
              <button className="btn-primary" onClick={() => setIsAddingFuel(!isAddingFuel)}>
                {isAddingFuel ? 'Cancel' : 'Add Fuel Log'}
              </button>
            )}
          </div>

          {isAddingFuel && isOwner && (
            <div className="glass-panel animate-fade-in" style={{ marginBottom: 'var(--space-6)' }}>
              <form onSubmit={handleAddFuelLog}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Date</label>
                    <DatePicker selected={newFuelLog.date ? new Date(newFuelLog.date + 'T12:00:00') : null} onChange={(date: Date | null) => date && setNewFuelLog({...newFuelLog, date: date.toISOString().split('T')[0]})} required className="input-field" dateFormat="yyyy-MM-dd" />
                  </div>
                  <div>
                    <label className="input-label">Odometer</label>
                    <input type="number" required className="input-field" value={newFuelLog.odometer} onChange={e => setNewFuelLog({...newFuelLog, odometer: e.target.value})} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                  <div>
                    <label className="input-label">Volume ({measurementSystem === 'metric' ? 'Liters' : 'Gallons'})</label>
                    <input type="number" step="0.01" required className="input-field" value={newFuelLog.volume} onChange={e => setNewFuelLog({...newFuelLog, volume: e.target.value})} />
                  </div>
                  <div>
                    <label className="input-label">Cost ($)</label>
                    <input type="number" step="0.01" required className="input-field" value={newFuelLog.cost} onChange={e => setNewFuelLog({...newFuelLog, cost: e.target.value})} />
                  </div>
                </div>

                <div style={{ marginBottom: 'var(--space-4)' }}>
                  <label className="input-label">Notes (Optional)</label>
                  <textarea className="input-field" rows={2} value={newFuelLog.notes} onChange={e => setNewFuelLog({...newFuelLog, notes: e.target.value})} />
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                  <button type="submit" className="btn-primary" disabled={addingFuelLog}>
                    {addingFuelLog ? 'Saving...' : 'Save Fuel Log'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {fuelLogs.length === 0 ? (
            <div className="glass-panel flex-center" style={{ padding: 'var(--space-8) 0', color: 'var(--text-muted)' }}>
              <p>No fuel logs added yet.</p>
            </div>
          ) : (
            fuelLogs.map(log => (
              <div key={log.id} className="glass-panel" style={{ marginBottom: 'var(--space-4)', padding: 'var(--space-4)' }}>
                {editingFuelLogId === log.id ? (
                  <form onSubmit={handleUpdateFuelLog}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                      <div>
                        <label className="input-label">Date</label>
                        <DatePicker selected={editFuelLogForm.date ? new Date(editFuelLogForm.date + 'T12:00:00') : null} onChange={(date: Date | null) => date && setEditFuelLogForm({...editFuelLogForm, date: date.toISOString().split('T')[0]})} required className="input-field" dateFormat="yyyy-MM-dd" />
                      </div>
                      <div>
                        <label className="input-label">Odometer</label>
                        <input type="number" required className="input-field" value={editFuelLogForm.odometer ?? ''} onChange={e => setEditFuelLogForm({...editFuelLogForm, odometer: e.target.value === '' ? '' : Number(e.target.value)} as any)} />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
                      <div>
                        <label className="input-label">Volume ({measurementSystem === 'metric' ? 'Liters' : 'Gallons'})</label>
                        <input type="number" step="0.01" required className="input-field" value={editFuelLogForm.volume ?? ''} onChange={e => setEditFuelLogForm({...editFuelLogForm, volume: e.target.value === '' ? '' : Number(e.target.value)} as any)} />
                      </div>
                      <div>
                        <label className="input-label">Cost ($)</label>
                        <input type="number" step="0.01" required className="input-field" value={editFuelLogForm.cost ?? ''} onChange={e => setEditFuelLogForm({...editFuelLogForm, cost: e.target.value === '' ? '' : Number(e.target.value)} as any)} />
                      </div>
                    </div>
                    <div style={{ marginBottom: 'var(--space-4)' }}>
                      <label className="input-label">Notes</label>
                      <textarea className="input-field" rows={2} value={editFuelLogForm.notes || ''} onChange={e => setEditFuelLogForm({...editFuelLogForm, notes: e.target.value})} />
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                      <button type="submit" className="btn-primary" disabled={updatingFuelLog}>{updatingFuelLog ? 'Saving...' : 'Save'}</button>
                      <button type="button" className="btn-secondary" onClick={() => setEditingFuelLogId(null)} disabled={updatingFuelLog}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex-between" style={{ marginBottom: 'var(--space-2)' }}>
                      <div style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'baseline' }}>
                        <h3 style={{ margin: 0, fontSize: '1.25rem' }}>{log.volume.toFixed(2)} {measurementSystem === 'metric' ? 'L' : 'gal'}</h3>
                        <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>{new Date(log.date + 'T12:00:00').toLocaleDateString()}</span>
                      </div>
                      {isOwner && (
                        <div style={{ position: 'relative' }}>
                          <button 
                            onClick={() => setActiveFuelLogMenu(activeFuelLogMenu === log.id ? null : log.id || null)} 
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1.25rem', padding: '0 var(--space-1)' }}
                          >
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="12" r="1"></circle>
                              <circle cx="12" cy="5" r="1"></circle>
                              <circle cx="12" cy="19" r="1"></circle>
                            </svg>
                          </button>
                          {activeFuelLogMenu === log.id && (
                            <div className="glass-panel animate-fade-in" style={{ position: 'absolute', top: '100%', right: 0, padding: 'var(--space-2) 0', zIndex: 10, minWidth: '120px', boxShadow: 'var(--shadow-lg)' }}>
                              <button onClick={() => { handleEditFuelLogClick(log); setActiveFuelLogMenu(null); }} style={{ display: 'block', width: '100%', padding: 'var(--space-2) var(--space-4)', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '0.9rem' }}>Edit Log</button>
                              <button onClick={() => { log.id && handleDeleteFuelLog(log.id); setActiveFuelLogMenu(null); }} style={{ display: 'block', width: '100%', padding: 'var(--space-2) var(--space-4)', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--danger)', fontSize: '0.9rem' }}>Delete Log</button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-6)', marginBottom: 'var(--space-3)', fontSize: '0.875rem' }}>
                      <div><span style={{ color: 'var(--text-muted)' }}>Odometer:</span> {log.odometer.toLocaleString()} {measurementSystem === 'metric' ? 'km' : 'mi'}</div>
                      {log.cost > 0 && <div><span style={{ color: 'var(--text-muted)' }}>Cost:</span> ${log.cost.toFixed(2)}</div>}
                    </div>
                    {log.notes && <p style={{ margin: 0, marginBottom: 'var(--space-1)', fontSize: '0.95rem' }}>{log.notes}</p>}
                  </>
                )}
              </div>
            ))
          )}
        </>
      )}

      {activeTab === 'todos' && (
        <>
          <div className="flex-between" style={{ marginBottom: 'var(--space-6)' }}>
            <h2 style={{ fontSize: '1.25rem' }}>To-Do List</h2>
          </div>
          
          {isOwner && (
            <form onSubmit={handleAddTodo} style={{ display: 'flex', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
              <input 
                type="text" 
                className="input-field" 
                placeholder="What needs to be done?" 
                value={newTodoTask} 
                onChange={(e) => setNewTodoTask(e.target.value)} 
                required
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn-primary" disabled={addingTodo || !newTodoTask.trim()}>
                {addingTodo ? 'Adding...' : 'Add Task'}
              </button>
            </form>
          )}

          {todos.length === 0 ? (
            <div className="glass-panel flex-center" style={{ padding: 'var(--space-8) 0', color: 'var(--text-muted)' }}>
              <p>No tasks on your to-do list.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {todos.map(todo => (
                <div key={todo.id} className="glass-panel flex-between" style={{ padding: 'var(--space-3) var(--space-4)', opacity: todo.isCompleted ? 0.6 : 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
                    {isOwner ? (
                      <input 
                        type="checkbox" 
                        checked={todo.isCompleted} 
                        onChange={() => handleToggleTodo(todo)} 
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                    ) : (
                      <input 
                        type="checkbox" 
                        checked={todo.isCompleted} 
                        disabled 
                        style={{ width: '18px', height: '18px' }}
                      />
                    )}
                    <span style={{ fontSize: '1rem', textDecoration: todo.isCompleted ? 'line-through' : 'none', color: todo.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                      {todo.task}
                    </span>
                  </div>
                  {isOwner && (
                    <button 
                      onClick={() => todo.id && handleDeleteTodo(todo.id)} 
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', padding: 'var(--space-1)', display: 'flex', alignItems: 'center' }}
                      title="Delete task"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* QR Code Modal */}
      {showQrModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="glass-panel animate-fade-in" style={{ background: 'var(--bg-primary)', padding: 'var(--space-6)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '90vw', position: 'relative' }}>
            <button onClick={() => setShowQrModal(false)} style={{ position: 'absolute', top: 'var(--space-4)', right: 'var(--space-4)', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)' }}>
              &times;
            </button>
            <h2 style={{ marginBottom: 'var(--space-2)', textAlign: 'center' }}>{vehicle.name || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--space-6)', textAlign: 'center' }}>Scan to view vehicle profile</p>
            
            <div style={{ display: 'flex', gap: 'var(--space-6)', marginBottom: 'var(--space-6)', flexWrap: 'wrap', justifyContent: 'center' }}>
              <div style={{ background: '#FFFFFF', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid #E5E7EB' }}>
                <div id="qr-standard">
                  <QRCode value={typeof window !== 'undefined' ? window.location.href : ''} size={160} fgColor="#000000" bgColor="transparent" />
                </div>
                <div className="hide-on-mobile" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 'var(--space-2)' }}>
                  <span style={{ fontSize: '0.875rem', color: '#000000', fontWeight: 500, marginBottom: 'var(--space-2)' }}>Standard</span>
                  <button className="btn-secondary" onClick={() => downloadSvg('qr-standard', `qrcode-${vehicleId}-standard.svg`)} style={{ fontSize: '0.75rem', padding: 'var(--space-1) var(--space-2)', background: '#F3F4F6', color: '#000', border: '1px solid #D1D5DB' }}>
                    Download SVG
                  </button>
                </div>
              </div>
              <div style={{ background: '#000000', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid #374151' }}>
                <div id="qr-inverted">
                  <QRCode value={typeof window !== 'undefined' ? window.location.href : ''} size={160} fgColor="#FFFFFF" bgColor="transparent" />
                </div>
                <div className="hide-on-mobile" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 'var(--space-2)' }}>
                  <span style={{ fontSize: '0.875rem', color: '#FFFFFF', fontWeight: 500, marginBottom: 'var(--space-2)' }}>Inverted</span>
                  <button className="btn-secondary" onClick={() => downloadSvg('qr-inverted', `qrcode-${vehicleId}-inverted.svg`)} style={{ fontSize: '0.75rem', padding: 'var(--space-1) var(--space-2)', background: '#374151', color: '#FFF', border: '1px solid #4B5563' }}>
                    Download SVG
                  </button>
                </div>
              </div>
            </div>

            <div className="hide-on-mobile" style={{ display: 'flex', gap: 'var(--space-4)' }}>
              <button className="btn-secondary" onClick={() => setShowQrModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {previewImageUrl && (
        <div 
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out' }}
          onClick={() => setPreviewImageUrl(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewImageUrl} alt="Preview" style={{ maxWidth: '90%', maxHeight: '90%', objectFit: 'contain', borderRadius: 'var(--radius-lg)' }} />
        </div>
      )}
    </div>
  );
}
