import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../config';

/**
 * Uploads a file to Firebase Storage and returns its download URL.
 * @param path The full path in storage where the file should be saved (e.g., 'vehicles/123/profile.jpg')
 * @param file The file object from the file input
 * @returns The public download URL for the uploaded file
 */
export const uploadFile = async (path: string, file: File): Promise<string> => {
  const storageRef = ref(storage, path);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(snapshot.ref);
  return downloadUrl;
};
