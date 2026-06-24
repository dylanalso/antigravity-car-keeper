import { collection, doc, getDocs, query, where, addDoc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { db } from '../config';
import { createFeedPost } from './feed';
import { Vehicle } from './vehicle';

export interface Todo {
  id?: string;
  vehicleId: string;
  task: string;
  isCompleted: boolean;
  createdAt: string;
}

export const addTodo = async (vehicleId: string, task: string) => {
  const todosRef = collection(db, 'todos');
  const newTodo = {
    vehicleId,
    task,
    isCompleted: false,
    createdAt: new Date().toISOString()
  };
  const docRef = await addDoc(todosRef, newTodo);
  
  // Create feed post if vehicle is public
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const vehicleSnap = await getDoc(vehicleRef);
  if (vehicleSnap.exists()) {
    const vehicle = vehicleSnap.data() as Vehicle;
    if (vehicle.isPublic) {
      await createFeedPost({
        ownerUid: vehicle.ownerUid,
        type: 'TODO_ADDED',
        vehicleId: vehicleId,
        vehicleName: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        referenceId: docRef.id,
        details: {
          title: task
        }
      });
    }
  }

  return { id: docRef.id, ...newTodo } as Todo;
};

export const getTodosByVehicle = async (vehicleId: string): Promise<Todo[]> => {
  const todosRef = collection(db, 'todos');
  const q = query(todosRef, where("vehicleId", "==", vehicleId));
  const querySnapshot = await getDocs(q);
  
  const todos: Todo[] = [];
  querySnapshot.forEach((doc) => {
    todos.push({ id: doc.id, ...doc.data() } as Todo);
  });
  
  return todos.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const updateTodo = async (id: string, updates: Partial<Todo>) => {
  const todoRef = doc(db, 'todos', id);
  await updateDoc(todoRef, updates);
};

export const deleteTodo = async (id: string) => {
  const todoRef = doc(db, 'todos', id);
  await deleteDoc(todoRef);
};

export const deleteTodosForVehicle = async (vehicleId: string) => {
  const todosRef = collection(db, 'todos');
  const q = query(todosRef, where("vehicleId", "==", vehicleId));
  const querySnapshot = await getDocs(q);
  
  const deletePromises = querySnapshot.docs.map(document => 
    deleteDoc(doc(db, 'todos', document.id))
  );
  
  await Promise.all(deletePromises);
};
